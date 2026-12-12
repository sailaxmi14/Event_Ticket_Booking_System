const { randomBytes } = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const Booking = require('../src/models/Booking');
const Event = require('../src/models/Event');
const User = require('../src/models/User');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const originalJwtSecret = process.env.JWT_SECRET;
const testJwtSecret = randomBytes(32).toString('base64url');
process.env.JWT_SECRET = testJwtSecret;

const emailPrefix = `book-create-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-BOOK-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;
let customer;
let token;

function bearerToken(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

async function createEvent(suffix, overrides = {}) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: `Booking Event ${suffix}`,
    venue: 'Test Arena',
    category: 'Sports',
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
    ticketPrice: 19.99,
    availableSeats: 10,
    ...overrides,
  }).save();
}

async function cleanup() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing booking test cleanup outside event_ticket_test.');
  }
  const eventIds = await Event.find({
    eventCode: new RegExp(`^${eventCodePrefix}`),
  }).distinct('_id');
  await Booking.deleteMany({ eventId: { $in: eventIds } });
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
  await deleteTestUsers(User, emailPrefix);
}

async function postBook(eventId, body, authToken = token) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', `Bearer ${authToken}`)
    .send(body);
}

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), Event.init(), Booking.init()]);
  testDatabaseReady = true;
  customer = await new User({
    name: 'Booking Test Customer',
    email: `${emailPrefix}-customer@example.com`,
    passwordHash: await bcrypt.hash('BookingPassword10', 10),
    role: 'customer',
  }).save();
  token = bearerToken(customer);
});

afterEach(cleanup);

afterAll(async () => {
  await cleanup();
  await closeTestDatabase();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

describe('POST /api/events/:id/book', () => {
  it('requires authentication', async () => {
    const event = await createEvent('unauthenticated');
    const response = await request(app).post(`/api/events/${event._id}/book`).send({ tickets: 1 });

    expect(response.status).toBe(401);
  });

  it('validates the event ID', async () => {
    const response = await postBook('not-an-object-id', { tickets: 1 });

    expect(response.status).toBe(400);
  });

  it('returns 404 for a nonexistent event', async () => {
    const missingId = new mongoose.Types.ObjectId();
    const response = await postBook(missingId, { tickets: 1 });

    expect(response.status).toBe(404);
  });

  it.each([undefined, null, 0, -1, 1.5, '2', true])(
    'rejects invalid ticket quantity %p',
    async (tickets) => {
      const event = await createEvent(`invalid-${String(tickets)}`);
      const body = tickets === undefined ? {} : { tickets };
      const response = await postBook(event._id, body);

      expect(response.status).toBe(400);
      expect((await Event.findById(event._id)).availableSeats).toBe(10);
    },
  );

  it('rejects a past event with 409', async () => {
    const event = await createEvent('past', {
      dateTime: new Date(Date.now() - 60 * 1000),
    });
    const response = await postBook(event._id, { tickets: 1 });

    expect(response.status).toBe(409);
  });

  it('rejects a sold-out event', async () => {
    const event = await createEvent('sold-out', { availableSeats: 0 });
    const response = await postBook(event._id, { tickets: 1 });

    expect(response.status).toBe(409);
  });

  it('rejects insufficient seats without changing inventory', async () => {
    const event = await createEvent('insufficient', { availableSeats: 3 });
    const response = await postBook(event._id, { tickets: 4 });

    expect(response.status).toBe(409);
    expect((await Event.findById(event._id)).availableSeats).toBe(3);
  });

  it('creates a confirmed booking and deducts exact inventory', async () => {
    const event = await createEvent('success', { ticketPrice: 19.99, availableSeats: 10 });
    const response = await postBook(event._id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      tickets: 2,
      unitPrice: 19.99,
      totalPrice: 39.98,
      status: 'confirmed',
    });
    expect((await Event.findById(event._id)).availableSeats).toBe(8);
  });

  it('allows multiple bookings and preserves snapshots after price changes', async () => {
    const event = await createEvent('multiple', { ticketPrice: 12.5, availableSeats: 10 });
    const first = await postBook(event._id, { tickets: 2 });
    await Event.findByIdAndUpdate(event._id, { ticketPrice: 25 });
    const second = await postBook(event._id, { tickets: 1 });

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.booking.totalPrice).toBe(25);
    expect(second.body.booking.totalPrice).toBe(25);
    expect(await Booking.countDocuments({ eventId: event._id, userId: customer._id })).toBe(2);
  });

  it('prevents concurrent bookings from overbooking inventory', async () => {
    const event = await createEvent('concurrent', { availableSeats: 5 });
    const responses = await Promise.all([
      postBook(event._id, { tickets: 3 }),
      postBook(event._id, { tickets: 3 }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect((await Event.findById(event._id)).availableSeats).toBe(2);
  });
});
