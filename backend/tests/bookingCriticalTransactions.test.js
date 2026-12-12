const { randomBytes } = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const Booking = require('../src/models/Booking');
const Event = require('../src/models/Event');
const User = require('../src/models/User');
const { addSeats, bookTickets } = require('../src/services/bookingService');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const originalJwtSecret = process.env.JWT_SECRET;
const testJwtSecret = randomBytes(32).toString('base64url');
process.env.JWT_SECRET = testJwtSecret;

const emailPrefix = `booking-critical-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-CRITICAL-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;
let customer;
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
    name: `Critical ${suffix}`,
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: await bcrypt.hash('CriticalPassword10', 10),
    role,
  }).save();
}

async function createEvent(suffix, overrides = {}) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Critical Transaction Event',
    venue: 'Critical Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 72 * 60 * 60 * 1000),
    ticketPrice: 25,
    availableSeats: 10,
    ...overrides,
  }).save();
}

async function cleanup() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing critical transaction cleanup outside event_ticket_test.');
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
  admin = await createUser('admin', 'admin');
  customerToken = tokenFor(customer);
  adminToken = tokenFor(admin);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await cleanup();
});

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

describe('Critical booking transaction safety', () => {
  it('rolls inventory and booking creation back when Booking.create fails', async () => {
    const event = await createEvent('booking-create-failure');
    jest.spyOn(Booking, 'create').mockRejectedValueOnce(new Error('controlled booking insert failure'));

    await expect(
      bookTickets(event._id.toString(), customer._id.toString(), { tickets: 3 }),
    ).rejects.toThrow('controlled booking insert failure');

    expect(await Booking.countDocuments({ eventId: event._id })).toBe(0);
    expect((await Event.findById(event._id)).availableSeats).toBe(10);
  });

  it('rolls cancellation status and inventory back when seat restoration fails', async () => {
    const event = await createEvent('cancel-restoration-failure');
    const booking = await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 4,
      unitPrice: 25,
      totalPrice: 100,
      status: 'confirmed',
    }).save();
    await Event.findByIdAndUpdate(event._id, { availableSeats: 6 });
    jest.spyOn(Event, 'findOneAndUpdate').mockRejectedValueOnce(
      new Error('controlled seat restoration failure'),
    );

    const response = await request(app)
      .post(`/api/bookings/${booking._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(response.status).toBe(500);
    const storedBooking = await Booking.findById(booking._id);
    const storedEvent = await Event.findById(event._id);
    expect(storedBooking.status).toBe('confirmed');
    expect(storedBooking.cancelledAt).toBeNull();
    expect(storedEvent.availableSeats).toBe(6);
  });

  it('rejects seat additions that would exceed the safe integer limit', async () => {
    const event = await createEvent('safe-integer', {
      availableSeats: Number.MAX_SAFE_INTEGER - 1,
    });

    await expect(addSeats(event._id.toString(), { seats: 2 })).rejects.toMatchObject({
      statusCode: 400,
    });
    expect((await Event.findById(event._id)).availableSeats).toBe(
      Number.MAX_SAFE_INTEGER - 1,
    );
  });

  it('allows only one of concurrent cancellation requests to restore seats', async () => {
    const event = await createEvent('concurrent-cancel-critical');
    const booking = await new Booking({
      userId: customer._id,
      eventId: event._id,
      tickets: 3,
      unitPrice: 25,
      totalPrice: 75,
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
    expect((await Event.findById(event._id)).availableSeats).toBe(13);
  });

  it('keeps inventory accurate during concurrent seat additions and bookings', async () => {
    const event = await createEvent('concurrent-inventory', { availableSeats: 5 });

    const [seatResponse, bookingResponse] = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 }),
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ tickets: 5 }),
    ]);

    expect([seatResponse.status, bookingResponse.status]).toEqual(
      expect.arrayContaining([200, 201]),
    );
    const storedEvent = await Event.findById(event._id);
    expect(storedEvent.availableSeats).toBeGreaterThanOrEqual(0);
    expect(storedEvent.availableSeats).toBeLessThanOrEqual(10);
  });
});
