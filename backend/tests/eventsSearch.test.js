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

const emailPrefix = `event-search-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-SEARCH-${process.pid}-${Date.now()}`;
const baseTime = Date.now() + 5 * 24 * 60 * 60 * 1000;
let testDatabaseReady = false;
let token;

async function createUser() {
  return new User({
    name: 'Event Search Test Customer',
    email: `${emailPrefix}-customer@example.com`,
    passwordHash: 'test-only-password-hash',
    role: 'customer',
  }).save();
}

function eventData(suffix, overrides = {}) {
  return {
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Autumn Symphony',
    venue: 'Grand Hall',
    category: 'Concert',
    dateTime: new Date(baseTime).toISOString(),
    ticketPrice: 80,
    availableSeats: 10,
    ...overrides,
  };
}

async function createEvent(suffix, overrides) {
  return new Event(eventData(suffix, overrides)).save();
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event search test cleanup outside event_ticket_test.');
  }
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
}

async function search(query) {
  return request(app)
    .get('/api/events/search')
    .set('Authorization', `Bearer ${token}`)
    .query(query);
}

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  await Event.init();
  testDatabaseReady = true;
  const user = await createUser();
  token = jwt.sign({}, testJwtSecret, {
    algorithm: 'HS256',
    expiresIn: '1h',
    subject: user._id.toString(),
  });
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

describe('GET /api/events/search', () => {
  it('requires authentication', async () => {
    const response = await request(app).get('/api/events/search');

    expect(response.status).toBe(401);
  });

  it('matches name and venue case-insensitively using partial values', async () => {
    const event = await createEvent('partial-match');

    const response = await search({ name: 'sYmPh', venue: 'hAlL' });

    expect(response.status).toBe(200);
    expect(response.body.map((item) => item.id)).toEqual([event._id.toString()]);
  });

  it('supports category filtering', async () => {
    const conference = await createEvent('conference', {
      name: 'Technology Summit',
      category: 'Conference',
    });
    await createEvent('concert', { name: 'Evening Concert' });

    const response = await search({ category: 'Conference' });

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.id)).toEqual([conference._id.toString()]);
  });

  it('excludes past events even when they match the search filters', async () => {
    const upcoming = await createEvent('future-only', {
      name: 'Future-Only Show',
      dateTime: new Date(baseTime).toISOString(),
    });
    await createEvent('past-match', {
      name: 'Future-Only Show',
      dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    });

    const response = await search({ name: 'Future-Only' });

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.id)).toEqual([upcoming._id.toString()]);
  });

  it('supports inclusive date and price ranges', async () => {
    const matching = await createEvent('range-match', {
      dateTime: new Date(baseTime).toISOString(),
      ticketPrice: 75.5,
    });
    await createEvent('range-too-early', {
      dateTime: new Date(baseTime - 24 * 60 * 60 * 1000).toISOString(),
      ticketPrice: 75.5,
    });
    await createEvent('range-too-expensive', {
      dateTime: new Date(baseTime).toISOString(),
      ticketPrice: 100,
    });

    const response = await search({
      startDate: new Date(baseTime).toISOString(),
      endDate: new Date(baseTime).toISOString(),
      minPrice: '75.5',
      maxPrice: '80',
    });

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.id)).toEqual([matching._id.toString()]);
  });

  it('combines all supplied filters with AND logic', async () => {
    const matching = await createEvent('and-match', {
      name: 'Autumn Symphony',
      venue: 'Grand Hall',
      category: 'Concert',
      dateTime: new Date(baseTime).toISOString(),
      ticketPrice: 80,
    });
    await createEvent('and-wrong-venue', { venue: 'Riverside Arena' });
    await createEvent('and-wrong-category', { category: 'Conference' });

    const response = await search({
      name: 'autumn',
      venue: 'grand',
      category: 'Concert',
      startDate: new Date(baseTime - 1000).toISOString(),
      endDate: new Date(baseTime + 1000).toISOString(),
      minPrice: '75',
      maxPrice: '85',
    });

    expect(response.status).toBe(200);
    expect(response.body.map((event) => event.id)).toEqual([matching._id.toString()]);
  });

  it('treats regular-expression characters in search text literally', async () => {
    await createEvent('regex-literal', { name: 'Plain Text Name' });

    const response = await search({ name: '[' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it.each([
    ['unsupported category', { category: 'Festival' }],
    ['invalid start date', { startDate: 'not-a-date' }],
    ['invalid end date', { endDate: 'not-a-date' }],
    [
      'reversed date range',
      {
        startDate: new Date(baseTime + 1000).toISOString(),
        endDate: new Date(baseTime).toISOString(),
      },
    ],
    ['invalid minimum price', { minPrice: 'free' }],
    ['negative maximum price', { maxPrice: '-1' }],
    ['reversed price range', { minPrice: '90', maxPrice: '20' }],
    ['unknown query parameter', { admin: 'true' }],
    ['empty name', { name: '   ' }],
  ])('rejects an %s query', async (description, query) => {
    const response = await search(query);

    expect(response.status).toBe(400);
  });

  it('returns an empty array when no upcoming event matches', async () => {
    const response = await search({ name: `${eventCodePrefix}-no-match` });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
