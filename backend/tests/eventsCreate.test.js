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

const emailPrefix = `event-create-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-CREATE-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

function eventInput(suffix) {
  return {
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Assessment Concert',
    venue: 'City Hall',
    category: 'Concert',
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 125.5,
    availableSeats: 30,
  };
}

async function createUser(suffix, role) {
  return new User({
    name: 'Event API Test User',
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: 'test-only-password-hash',
    role,
  }).save();
}

function bearerToken(user) {
  return jwt.sign(
    { role: 'customer' },
    testJwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: '1h',
      subject: user._id.toString(),
    },
  );
}

async function createEvent(user, body) {
  return request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${bearerToken(user)}`)
    .send(body);
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event API test cleanup outside event_ticket_test.');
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

describe('POST /api/events', () => {
  it('requires authentication', async () => {
    const response = await request(app).post('/api/events').send(eventInput('unauthenticated'));

    expect(response.status).toBe(401);
  });

  it('allows only administrators to create events', async () => {
    const customer = await createUser('customer', 'customer');
    const response = await createEvent(customer, eventInput('customer'));

    expect(response.status).toBe(403);
  });

  it('creates an event and returns its normalized fields', async () => {
    const admin = await createUser('admin-success', 'admin');
    const body = eventInput('success');
    body.eventCode = `  ${body.eventCode.toLowerCase()}  `;
    body.name = '  Assessment Concert  ';
    body.venue = '  City Hall  ';

    const response = await createEvent(admin, body);

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({
      id: expect.any(String),
      eventCode: body.eventCode.trim().toUpperCase(),
      name: 'Assessment Concert',
      venue: 'City Hall',
      category: 'Concert',
      ticketPrice: 125.5,
      availableSeats: 30,
    });
    expect(await Event.countDocuments({ eventCode: body.eventCode.trim().toUpperCase() })).toBe(1);
  });

  it.each([
    'eventCode',
    'name',
    'venue',
    'category',
    'dateTime',
    'ticketPrice',
    'availableSeats',
  ])('rejects a request missing %s', async (field) => {
    const admin = await createUser(`missing-${field}`, 'admin');
    const body = eventInput(`missing-${field}`);
    delete body[field];

    const response = await createEvent(admin, body);

    expect(response.status).toBe(400);
  });

  it.each(['role', '_id', 'createdAt', 'updatedAt'])(
    'rejects protected or unexpected field %s',
    async (field) => {
      const admin = await createUser(`protected-${field}`, 'admin');
      const body = {
        ...eventInput(`protected-${field}`),
        [field]: field === 'role' ? 'admin' : 'protected',
      };

      const response = await createEvent(admin, body);

      expect(response.status).toBe(400);
    },
  );

  it.each([
    ['past', new Date(Date.now() - 60 * 1000).toISOString()],
    ['current', new Date().toISOString()],
  ])('rejects an event starting at or before now (%s)', async (description, dateTime) => {
    const admin = await createUser(`not-future-${description}`, 'admin');

    const response = await createEvent(admin, {
      ...eventInput(`not-future-${description}`),
      dateTime,
    });

    expect(response.status).toBe(400);
  });

  it('rejects duplicate normalized event codes with HTTP 409', async () => {
    const admin = await createUser('duplicate-code', 'admin');
    const body = eventInput('duplicate');
    await new Event(body).save();
    const duplicateBody = {
      ...eventInput('different-body'),
      eventCode: `  ${body.eventCode.toLowerCase()}  `,
    };

    const response = await createEvent(admin, duplicateBody);

    expect(response.status).toBe(409);
  });

  it('rejects invalid category, date, price, and seat values', async () => {
    const admin = await createUser('invalid-values', 'admin');
    const invalidBodies = [
      { ...eventInput('bad-category'), category: 'Festival' },
      { ...eventInput('bad-date'), dateTime: 'not-a-date' },
      { ...eventInput('bad-price'), ticketPrice: 12.345 },
      { ...eventInput('bad-seats'), availableSeats: 2.5 },
    ];

    for (const body of invalidBodies) {
      const response = await createEvent(admin, body);
      expect(response.status).toBe(400);
    }
  });
});
