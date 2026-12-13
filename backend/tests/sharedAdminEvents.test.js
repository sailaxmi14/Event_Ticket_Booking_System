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
const emailPrefix = `shared-event-${suffix}`;
const eventCodePrefix = `EVT-SHARED-${suffix}`;
let testDatabaseReady = false;
let sequence = 0;

async function createUser(role, name) {
  sequence += 1;
  return new User({
    name,
    email: `${emailPrefix}-${sequence}@example.com`,
    passwordHash: 'test-only-password-hash',
    role,
  }).save();
}

function bearerToken(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

function eventInput() {
  return {
    eventCode: `${eventCodePrefix}-ONE`,
    name: 'Shared Admin Event',
    venue: 'City Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 125,
    availableSeats: 10,
  };
}

async function cleanupTestData() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing shared event test cleanup outside event_ticket_test.');
  }

  const users = await User.find({
    email: new RegExp(`^${emailPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  }).select('_id');
  const events = await Event.find({
    eventCode: new RegExp(`^${eventCodePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  }).select('_id');
  const userIds = users.map((user) => user._id);
  const eventIds = events.map((event) => event._id);

  if (userIds.length || eventIds.length) {
    await Booking.deleteMany({
      $or: [
        ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
        ...(eventIds.length ? [{ eventId: { $in: eventIds } }] : []),
      ],
    });
  }
  await Event.deleteMany({
    eventCode: new RegExp(`^${eventCodePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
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

describe('shared events across administrator and customer accounts', () => {
  it('shares event creation, updates, inventory, booking and cancellation across accounts', async () => {
    const adminOne = await createUser('admin', 'Shared Event Admin One');
    const adminTwo = await createUser('admin', 'Shared Event Admin Two');
    const customer = await createUser('customer', 'Shared Event Customer');
    const adminOneToken = bearerToken(adminOne);
    const adminTwoToken = bearerToken(adminTwo);
    const customerToken = bearerToken(customer);

    const createResponse = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminOneToken}`)
      .send(eventInput());

    expect(createResponse.status).toBe(201);
    const eventId = createResponse.body.event.id;

    const adminTwoList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminTwoToken}`);
    expect(adminTwoList.status).toBe(200);
    expect(adminTwoList.body).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: eventId,
        name: 'Shared Admin Event',
        availableSeats: 10,
      }),
    ]));

    const updateResponse = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminTwoToken}`)
      .send({ name: 'Updated Shared Admin Event' });
    expect(updateResponse.status).toBe(200);

    const adminOneList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminOneToken}`);
    expect(adminOneList.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: eventId, name: 'Updated Shared Admin Event' }),
    ]));

    const customerList = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(customerList.status).toBe(200);
    expect(customerList.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: eventId, name: 'Updated Shared Admin Event', availableSeats: 10 }),
    ]));

    const addSeatsResponse = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminTwoToken}`)
      .send({ seats: 5 });
    expect(addSeatsResponse.status).toBe(200);

    const inventoryAfterAddingSeats = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminOneToken}`);
    expect(inventoryAfterAddingSeats.body.find((event) => event.id === eventId).availableSeats).toBe(15);

    const bookingResponse = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ tickets: 4 });
    expect(bookingResponse.status).toBe(201);

    const inventoryAfterBooking = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminTwoToken}`);
    expect(inventoryAfterBooking.body.find((event) => event.id === eventId).availableSeats).toBe(11);

    const cancelResponse = await request(app)
      .post(`/api/bookings/${bookingResponse.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(cancelResponse.status).toBe(200);

    const inventoryAfterCancellation = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminOneToken}`);
    expect(inventoryAfterCancellation.body.find((event) => event.id === eventId).availableSeats).toBe(15);
  });
});
