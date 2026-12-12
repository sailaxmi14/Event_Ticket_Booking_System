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

const emailPrefix = `booking-inventory-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-BI-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;
let customer;
let otherCustomer;
let admin;
let customerToken;
let adminToken;

function tokenFor(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

async function createUser(suffix, role) {
  return new User({
    name: `Booking Inventory ${suffix}`,
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: await bcrypt.hash('InventoryPassword10', 10),
    role,
  }).save();
}

async function createEvent(suffix, overrides = {}) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: `Inventory Event ${suffix}`,
    venue: 'Inventory Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
    ticketPrice: 30,
    availableSeats: 10,
    ...overrides,
  }).save();
}

async function cleanup() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing booking inventory cleanup outside event_ticket_test.');
  }
  const eventIds = await Event.find({
    eventCode: new RegExp(`^${eventCodePrefix}`),
  }).distinct('_id');
  await Booking.deleteMany({ eventId: { $in: eventIds } });
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
}

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([User.init(), Event.init(), Booking.init()]);
  testDatabaseReady = true;
  customer = await createUser('customer', 'customer');
  otherCustomer = await createUser('other', 'customer');
  admin = await createUser('admin', 'admin');
  customerToken = tokenFor(customer);
  adminToken = tokenFor(admin);
});

afterEach(cleanup);

afterAll(async () => {
  await cleanup();
  await deleteTestUsers(User, emailPrefix);
  await closeTestDatabase();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

describe('Booking inventory and history', () => {
  it('requires authentication and admin role to add seats', async () => {
    const event = await createEvent('auth-add');

    const unauthenticated = await request(app)
      .post(`/api/events/${event._id}/add-seats`)
      .send({ seats: 5 });
    const customerResponse = await request(app)
      .post(`/api/events/${event._id}/add-seats`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ seats: 5 });

    expect(unauthenticated.status).toBe(401);
    expect(customerResponse.status).toBe(403);
  });

  it.each([undefined, 0, -1, 1.5, '10', true])(
    'rejects invalid add-seats quantity %p',
    async (seats) => {
      const event = await createEvent(`invalid-add-${String(seats)}`);
      const body = seats === undefined ? {} : { seats };
      const response = await request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body);

      expect(response.status).toBe(400);
    },
  );

  it('atomically adds seats and returns the updated event', async () => {
    const event = await createEvent('success-add');
    const response = await request(app)
      .post(`/api/events/${event._id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 7 });

    expect(response.status).toBe(200);
    expect(response.body.event.availableSeats).toBe(17);
  });

  it('prevents concurrent seat additions and bookings from overbooking', async () => {
    const event = await createEvent('concurrent-add', { availableSeats: 5 });
    const responses = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 }),
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ tickets: 5 }),
    ]);

    expect(responses.map((response) => response.status)).toContain(200);
    expect(responses.map((response) => response.status)).toContain(201);
    const stored = await Event.findById(event._id);
    expect(stored.availableSeats).toBeGreaterThanOrEqual(0);
  });

  it('returns only the authenticated user booking history in newest-first order', async () => {
    const event = await createEvent('history');
    await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 2,
      unitPrice: 30,
      totalPrice: 60,
      bookedAt: new Date(Date.now() - 1000),
    }).save();
    await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 1,
      unitPrice: 30,
      totalPrice: 30,
      bookedAt: new Date(),
    }).save();
    await new Booking({
      userId: otherCustomer._id,
      eventId: event._id,
      tickets: 4,
      unitPrice: 30,
      totalPrice: 120,
    }).save();

    const response = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(2);
    expect(response.body.bookings[0].event.eventCode).toBe(event.eventCode);
    expect(response.body.bookings.every((booking) => booking.userId === undefined)).toBe(true);
  });

  it('allows complete cancellation and restores exactly the booked seats', async () => {
    const event = await createEvent('cancel-success', { availableSeats: 8 });
    const booking = await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 3,
      unitPrice: 30,
      totalPrice: 90,
    }).save();

    const response = await request(app)
      .post(`/api/bookings/${booking._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe('cancelled');
    expect(response.body.booking.cancelledAt).not.toBeNull();
    expect((await Event.findById(event._id)).availableSeats).toBe(11);
  });

  it('rejects repeated cancellation and cancellation after event start', async () => {
    const futureEvent = await createEvent('repeat-cancel');
    const repeated = await new Booking({
      userId: customer._id,
      eventId: futureEvent._id,
      tickets: 1,
      unitPrice: 30,
      totalPrice: 30,
      status: 'cancelled',
      cancelledAt: new Date(),
    }).save();

    const repeatedResponse = await request(app)
      .post(`/api/bookings/${repeated._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);

    const pastEvent = await createEvent('past-cancel', {
      dateTime: new Date(Date.now() - 60 * 1000),
    });
    const pastBooking = await new Booking({
      userId: customer._id,
      eventId: pastEvent._id,
      tickets: 1,
      unitPrice: 30,
      totalPrice: 30,
    }).save();
    const pastResponse = await request(app)
      .post(`/api/bookings/${pastBooking._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(repeatedResponse.status).toBe(409);
    expect(pastResponse.status).toBe(409);
  });

  it('forbids another user and even an admin from cancelling the booking', async () => {
    const event = await createEvent('unauthorized-cancel');
    const booking = await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 1,
      unitPrice: 30,
      totalPrice: 30,
    }).save();

    const otherResponse = await request(app)
      .post(`/api/bookings/${booking._id}/cancel`)
      .set('Authorization', `Bearer ${tokenFor(otherCustomer)}`);
    const adminResponse = await request(app)
      .post(`/api/bookings/${booking._id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(otherResponse.status).toBe(403);
    expect(adminResponse.status).toBe(403);
  });

  it('prevents concurrent cancellation requests from restoring seats twice', async () => {
    const event = await createEvent('concurrent-cancel', { availableSeats: 7 });
    const booking = await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 3,
      unitPrice: 30,
      totalPrice: 90,
    }).save();

    const responses = await Promise.all([
      request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`),
      request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect((await Event.findById(event._id)).availableSeats).toBe(10);
  });
});
