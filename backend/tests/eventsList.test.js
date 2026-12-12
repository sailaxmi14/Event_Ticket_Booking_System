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

const emailPrefix = `event-list-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-LIST-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

async function createUser() {
  return new User({
    name: 'Event List Test Customer',
    email: `${emailPrefix}-customer@example.com`,
    passwordHash: 'test-only-password-hash',
    role: 'customer',
  }).save();
}

function bearerToken(user) {
  return jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
}

async function createEvent(suffix, dateTime, availableSeats = 12) {
  return new Event({
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: `Event ${suffix}`,
    venue: 'City Hall',
    category: 'Concert',
    dateTime,
    ticketPrice: 75,
    availableSeats,
  }).save();
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event list test cleanup outside event_ticket_test.');
  }
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
}

let user;
let token;

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  await Event.init();
  testDatabaseReady = true;
  user = await createUser();
  token = bearerToken(user);
});

afterEach(deleteTestEvents);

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

describe('GET /api/events', () => {
  it('requires authentication', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(401);
  });

  it('returns only upcoming events in ascending date order, including sold-out events', async () => {
    const later = await createEvent('later', new Date(Date.now() + 72 * 60 * 60 * 1000), 10);
    const soldOut = await createEvent('sold-out', new Date(Date.now() + 24 * 60 * 60 * 1000), 0);
    await createEvent('past', new Date(Date.now() - 24 * 60 * 60 * 1000), 5);

    const response = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.id)).toEqual([
      soldOut._id.toString(),
      later._id.toString(),
    ]);
    expect(response.body[0].availableSeats).toBe(0);
  });

  it('returns an empty array when there are no upcoming events', async () => {
    await createEvent('only-past', new Date(Date.now() - 60 * 60 * 1000));

    const response = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
