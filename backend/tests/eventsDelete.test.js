const { randomBytes } = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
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

const emailPrefix = `event-delete-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-DELETE-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

async function createUser(suffix, role) {
  return new User({
    name: 'Event Delete Test User',
    email: `${emailPrefix}-${suffix}@example.com`,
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

async function createEvent(suffix) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Deletable Event',
    venue: 'City Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
    ticketPrice: 20,
    availableSeats: 10,
  }).save();
}

async function deleteEvent(user, id) {
  return request(app)
    .delete(`/api/events/${id}`)
    .set('Authorization', `Bearer ${bearerToken(user)}`);
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event delete test cleanup outside event_ticket_test.');
  }
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
}

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  await Event.init();
  testDatabaseReady = true;
});

afterEach(async () => {
  await deleteTestEvents();
  if (testDatabaseReady) {
    await deleteTestUsers(User, emailPrefix);
  }
});

afterAll(async () => {
  await deleteTestEvents();
  if (testDatabaseReady) {
    await deleteTestUsers(User, emailPrefix);
  }
  await closeTestDatabase();

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
});

describe('DELETE /api/events/:id', () => {
  it('requires authentication', async () => {
    const response = await request(app).delete('/api/events/507f1f77bcf86cd799439011');

    expect(response.status).toBe(401);
  });

  it('requires an administrator', async () => {
    const customer = await createUser('customer', 'customer');
    const event = await createEvent('customer-delete');
    const response = await deleteEvent(customer, event._id);

    expect(response.status).toBe(403);
    await expect(Event.exists({ _id: event._id })).resolves.not.toBeNull();
  });

  it('rejects an invalid event identifier', async () => {
    const admin = await createUser('invalid-id', 'admin');
    const response = await deleteEvent(admin, 'not-an-object-id');

    expect(response.status).toBe(400);
  });

  it('returns 404 for a valid identifier that does not exist', async () => {
    const admin = await createUser('missing-event', 'admin');
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await deleteEvent(admin, missingId);

    expect(response.status).toBe(404);
  });

  it('deletes an eligible event', async () => {
    const admin = await createUser('success', 'admin');
    const event = await createEvent('success');
    const response = await deleteEvent(admin, event._id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'Event deleted.' });
    await expect(Event.exists({ _id: event._id })).resolves.toBeNull();
  });
});
