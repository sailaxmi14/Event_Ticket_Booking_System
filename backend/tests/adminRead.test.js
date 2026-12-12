const { randomBytes } = require('crypto');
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

const suffix = `${process.pid}-${Date.now()}`;
const emailPrefix = `admin-read-${suffix}`;
const eventCodePrefix = `ADM-READ-${suffix}`;
let userSequence = 0;
let eventSequence = 0;
let testDatabaseReady = false;
let admin;
let customer;
let adminToken;
let customerToken;

function bearerToken(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

async function createUser(role = 'customer') {
  userSequence += 1;
  return new User({
    name: `Admin Read ${role} ${userSequence}`,
    email: `${emailPrefix}-${userSequence}@example.com`,
    passwordHash: 'test-only-password-hash',
    role,
  }).save();
}

async function createEvent(overrides = {}) {
  eventSequence += 1;
  return new Event({
    eventCode: `${eventCodePrefix}-${eventSequence}`,
    name: `Admin Read Event ${eventSequence}`,
    venue: 'City Hall',
    category: 'Concert',
    dateTime: new Date('2035-06-15T18:30:00.000Z'),
    ticketPrice: 125,
    availableSeats: 20,
    ...overrides,
  }).save();
}

async function createBooking(userId, eventId, overrides = {}) {
  return new Booking({
    userId,
    eventId,
    tickets: 2,
    unitPrice: '49.95',
    totalPrice: '99.90',
    bookedAt: new Date('2026-10-10T12:00:00.000Z'),
    status: 'confirmed',
    ...overrides,
  }).save();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function cleanupTestData() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing admin read test cleanup outside event_ticket_test.');
  }

  const users = await User.find({
    email: new RegExp(`^${escapeRegExp(emailPrefix)}`),
  }).select('_id');
  const userIds = users.map((user) => user._id);
  if (userIds.length) {
    await Booking.deleteMany({ userId: { $in: userIds } });
  }
  await Event.deleteMany({
    eventCode: new RegExp(`^${escapeRegExp(eventCodePrefix)}`),
  });
  await deleteTestUsers(User, emailPrefix);
}

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  await Event.init();
  await Booking.init();
  testDatabaseReady = true;
});

beforeEach(async () => {
  admin = await createUser('admin');
  customer = await createUser('customer');
  adminToken = bearerToken(admin);
  customerToken = bearerToken(customer);
});

afterEach(cleanupTestData);

afterAll(async () => {
  await cleanupTestData();
  await closeTestDatabase();

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

describe('admin read-only APIs', () => {
  it('lists customers including customers without bookings and returns accurate counts without credentials', async () => {
    const bookedCustomer = await createUser();
    const event = await createEvent();
    await createBooking(bookedCustomer._id, event._id);
    await createBooking(bookedCustomer._id, event._id, {
      status: 'cancelled',
      cancelledAt: new Date('2026-10-11T12:00:00.000Z'),
    });

    const response = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.users).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: customer._id.toString(),
        name: customer.name,
        email: customer.email,
        role: 'customer',
        createdAt: expect.any(String),
        totalBookings: 0,
        confirmedBookings: 0,
        cancelledBookings: 0,
      }),
      expect.objectContaining({
        id: bookedCustomer._id.toString(),
        totalBookings: 2,
        confirmedBookings: 1,
        cancelledBookings: 1,
      }),
    ]));
    expect(response.body.users.every((user) => !('password' in user) && !('passwordHash' in user))).toBe(true);
    expect(response.body.users.some((user) => user.role === 'admin')).toBe(false);
  });

  it('lists confirmed and cancelled bookings with safe populated details and original booking prices', async () => {
    const event = await createEvent({ ticketPrice: 999.99 });
    const older = await createBooking(customer._id, event._id, {
      bookedAt: new Date('2026-10-10T12:00:00.000Z'),
      unitPrice: '49.95',
      totalPrice: '99.90',
      status: 'confirmed',
    });
    const newer = await createBooking(customer._id, event._id, {
      bookedAt: new Date('2026-11-10T12:00:00.000Z'),
      unitPrice: '25.50',
      totalPrice: '51.00',
      status: 'cancelled',
      cancelledAt: new Date('2026-11-11T12:00:00.000Z'),
    });

    const response = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((booking) => booking.id)).toEqual([
      newer._id.toString(),
      older._id.toString(),
    ]);
    expect(response.body.bookings).toEqual(expect.arrayContaining([
      expect.objectContaining({
        customer: expect.objectContaining({ id: customer._id.toString(), name: customer.name, email: customer.email }),
        event: expect.objectContaining({
          id: event._id.toString(),
          eventCode: event.eventCode,
          name: event.name,
          venue: event.venue,
          dateTime: event.dateTime.toISOString(),
        }),
        tickets: 2,
        unitPrice: 49.95,
        totalPrice: 99.9,
        status: 'confirmed',
      }),
      expect.objectContaining({
        unitPrice: 25.5,
        totalPrice: 51,
        status: 'cancelled',
      }),
    ]));
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|password|token/i);
  });

  it('returns a selected customer history with populated events, and an empty list for a customer without bookings', async () => {
    const event = await createEvent();
    const booking = await createBooking(customer._id, event._id);

    const historyResponse = await request(app)
      .get(`/api/admin/users/${customer._id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);
    const emptyResponse = await request(app)
      .get(`/api/admin/users/${(await createUser())._id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(historyResponse.status).toBe(200);
    expect(historyResponse.body.bookings).toEqual([
      expect.objectContaining({
        id: booking._id.toString(),
        event: expect.objectContaining({
          id: event._id.toString(),
          eventCode: event.eventCode,
          name: event.name,
          venue: event.venue,
          dateTime: event.dateTime.toISOString(),
        }),
      }),
    ]);
    expect(emptyResponse.status).toBe(200);
    expect(emptyResponse.body.bookings).toEqual([]);
  });

  it('rejects invalid and nonexistent customer IDs', async () => {
    const invalidResponse = await request(app)
      .get('/api/admin/users/not-an-object-id/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    const missingResponse = await request(app)
      .get(`/api/admin/users/${new mongoose.Types.ObjectId()}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(invalidResponse.status).toBe(400);
    expect(missingResponse.status).toBe(404);
  });

  it('requires authentication and administrator authorization for all three endpoints', async () => {
    const paths = [
      '/api/admin/users',
      '/api/admin/bookings',
      `/api/admin/users/${customer._id}/bookings`,
    ];

    for (const path of paths) {
      const unauthenticated = await request(app).get(path);
      const forbidden = await request(app)
        .get(path)
        .set('Authorization', `Bearer ${customerToken}`);
      const authorized = await request(app)
        .get(path)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(unauthenticated.status).toBe(401);
      expect(forbidden.status).toBe(403);
      expect(authorized.status).toBe(200);
    }
  });

  it('does not modify bookings or event seat inventory while reading admin data', async () => {
    const event = await createEvent({ availableSeats: 14 });
    const booking = await createBooking(customer._id, event._id);
    const beforeBooking = await Booking.findById(booking._id).lean();
    const beforeEvent = await Event.findById(event._id).lean();

    const usersResponse = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    const bookingsResponse = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`);
    const historyResponse = await request(app)
      .get(`/api/admin/users/${customer._id}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(usersResponse.status).toBe(200);
    expect(bookingsResponse.status).toBe(200);
    expect(historyResponse.status).toBe(200);
    const afterBooking = await Booking.findById(booking._id).lean();
    const afterEvent = await Event.findById(event._id).lean();
    expect(afterBooking.status).toBe(beforeBooking.status);
    expect(afterBooking.tickets).toBe(beforeBooking.tickets);
    expect(afterBooking.unitPrice.toString()).toBe(beforeBooking.unitPrice.toString());
    expect(afterBooking.totalPrice.toString()).toBe(beforeBooking.totalPrice.toString());
    expect(afterEvent.availableSeats).toBe(beforeEvent.availableSeats);
  });
});
