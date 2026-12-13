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

const emailPrefix = `event-safeguard-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-SAFE-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;
let admin;
let customer;
let adminToken;
let customerToken;

function tokenFor(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

async function createUser(suffix, role) {
  return new User({
    name: `Safeguard ${suffix}`,
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: await bcrypt.hash('SafeguardPassword10', 10),
    role,
  }).save();
}

async function createEvent(suffix, overrides = {}) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Safeguard Event',
    venue: 'Safeguard Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 72 * 60 * 60 * 1000),
    ticketPrice: 40,
    availableSeats: 20,
    ...overrides,
  }).save();
}

async function createBooking(event, user, status = 'confirmed') {
  return new Booking({
    userId: user._id,
    eventId: event._id,
    tickets: 2,
    unitPrice: 40,
    totalPrice: 80,
    status,
    cancelledAt: status === 'cancelled' ? new Date() : null,
  }).save();
}

async function cleanup() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing safeguard cleanup outside event_ticket_test.');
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
  admin = await createUser('admin', 'admin');
  customer = await createUser('customer', 'customer');
  adminToken = tokenFor(admin);
  customerToken = tokenFor(customer);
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

describe('Event booking-history safeguards', () => {
  it('rejects deletion with confirmed booking history', async () => {
    const event = await createEvent('confirmed-delete');
    await createBooking(event, customer);

    const response = await request(app)
      .delete(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    await expect(Event.exists({ _id: event._id })).resolves.not.toBeNull();
  });

  it('rejects deletion with cancelled booking history', async () => {
    const event = await createEvent('cancelled-delete');
    await createBooking(event, customer, 'cancelled');

    const response = await request(app)
      .delete(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
  });

  it('allows deletion when no booking history exists', async () => {
    const event = await createEvent('no-history');

    const response = await request(app)
      .delete(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
  });

  it('prevents concurrent booking and deletion', async () => {
    const event = await createEvent('concurrent-delete', { availableSeats: 5 });
    const responses = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ tickets: 2 }),
      request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(
      (statuses[0] === 200 && statuses[1] === 404) ||
      (statuses[0] === 201 && statuses[1] === 409),
    ).toBe(true);
  });

  it('rejects rescheduling when confirmed bookings exist', async () => {
    const event = await createEvent('reschedule-confirmed');
    await createBooking(event, customer);
    const rescheduledDate = new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString();

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dateTime: rescheduledDate });

    expect(response.status).toBe(409);
  });

  it('allows metadata changes and ticket price updates without modifying bookings', async () => {
    const event = await createEvent('metadata-update');
    const booking = await createBooking(event, customer);

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Updated Name', ticketPrice: 55.5 });

    expect(response.status).toBe(200);
    expect(response.body.event.name).toBe('Updated Name');
    expect((await Booking.findById(booking._id)).unitPrice.toString()).toBe('40');
  });

  it('allows metadata and price changes when a confirmed booking event date is unchanged', async () => {
    const event = await createEvent('unchanged-date-confirmed');
    const booking = await createBooking(event, customer);
    const originalDateTime = event.dateTime.toISOString();

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Event Name',
        venue: 'Updated Venue',
        category: 'Theatre',
        ticketPrice: 55.5,
        dateTime: originalDateTime,
      });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      name: 'Updated Event Name',
      venue: 'Updated Venue',
      category: 'Theatre',
      ticketPrice: 55.5,
      dateTime: originalDateTime,
      availableSeats: 20,
    });

    const [storedEvent, storedBooking] = await Promise.all([
      Event.findById(event._id),
      Booking.findById(booking._id),
    ]);
    expect(storedEvent.dateTime.toISOString()).toBe(originalDateTime);
    expect(storedEvent.availableSeats).toBe(20);
    expect(storedBooking.unitPrice.toString()).toBe('40');
    expect(storedBooking.totalPrice.toString()).toBe('80');
  });

  it('coordinates concurrent booking and rescheduling', async () => {
    const event = await createEvent('concurrent-reschedule');
    const newDate = new Date(Date.now() + 96 * 60 * 60 * 1000).toISOString();

    const responses = await Promise.all([
      request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ tickets: 2 }),
      request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: newDate }),
    ]);

    const statuses = responses.map((response) => response.status).sort();
    expect(
      (statuses[0] === 200 && statuses[1] === 201) ||
      (statuses[0] === 201 && statuses[1] === 409),
    ).toBe(true);
  });
});
