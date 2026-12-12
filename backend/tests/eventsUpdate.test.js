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

const emailPrefix = `event-update-red-${process.pid}-${Date.now()}`;
const eventCodePrefix = `EVT-UPDATE-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

async function createUser(suffix, role) {
  const safeSuffix = suffix.replace(/[^a-zA-Z0-9-]/g, '-');

  return new User({
    name: 'Event Update Test User',
    email: `${emailPrefix}-${safeSuffix}@example.com`,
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
    name: 'Original Event Name',
    venue: 'Original Venue',
    category: 'Concert',
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
    ticketPrice: 40,
    availableSeats: 25,
  }).save();
}

async function updateEvent(user, id, body) {
  return request(app)
    .put(`/api/events/${id}`)
    .set('Authorization', `Bearer ${bearerToken(user)}`)
    .send(body);
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event update test cleanup outside event_ticket_test.');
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

describe('PUT /api/events/:id', () => {
  it('requires authentication', async () => {
    const response = await request(app)
      .put('/api/events/507f1f77bcf86cd799439011')
      .send({ name: 'Unauthorized Update' });

    expect(response.status).toBe(401);
  });

  it('requires an administrator', async () => {
    const customer = await createUser('customer', 'customer');
    const event = await createEvent('customer-update');
    const response = await updateEvent(customer, event._id, { name: 'Customer Update' });

    expect(response.status).toBe(403);
  });

  it('updates approved metadata and preserves available seats', async () => {
    const admin = await createUser('admin-success', 'admin');
    const event = await createEvent('success');
    const newDateTime = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const response = await updateEvent(admin, event._id, {
      eventCode: `${eventCodePrefix}-renamed`,
      name: 'Updated Event',
      venue: 'Updated Venue',
      category: 'Conference',
      dateTime: newDateTime,
      ticketPrice: 55.25,
    });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: event._id.toString(),
      eventCode: `${eventCodePrefix}-RENAMED`,
      name: 'Updated Event',
      venue: 'Updated Venue',
      category: 'Conference',
      ticketPrice: 55.25,
      availableSeats: 25,
    });
    const stored = await Event.findById(event._id);
    expect(stored.availableSeats).toBe(25);
  });

  it('rejects an invalid event identifier', async () => {
    const admin = await createUser('invalid-id', 'admin');
    const response = await updateEvent(admin, 'not-an-object-id', { name: 'Invalid ID' });

    expect(response.status).toBe(400);
  });

  it('returns 404 for a valid identifier that does not exist', async () => {
    const admin = await createUser('missing-event', 'admin');
    const missingId = new mongoose.Types.ObjectId().toString();
    const response = await updateEvent(admin, missingId, { name: 'Missing Event' });

    expect(response.status).toBe(404);
  });

  it('returns 409 when an update creates a duplicate event code', async () => {
    const admin = await createUser('duplicate-code', 'admin');
    const event = await createEvent('duplicate-source');
    const duplicate = await createEvent('duplicate-target');
    const response = await updateEvent(admin, event._id, {
      eventCode: duplicate.eventCode.toLowerCase(),
    });

    expect(response.status).toBe(409);
  });

  it.each(['availableSeats', '_id', 'createdAt', 'updatedAt', 'role'])(
    'rejects protected or unexpected field %s',
    async (field) => {
      const admin = await createUser(`protected-${field}`, 'admin');
      const event = await createEvent(`protected-${field}`);
      const response = await updateEvent(admin, event._id, {
        [field]: field === 'availableSeats' ? 100 : 'protected',
      });

      expect(response.status).toBe(400);
      const stored = await Event.findById(event._id);
      expect(stored.availableSeats).toBe(25);
    },
  );

  it.each([
    ['invalid date', { dateTime: 'not-a-date' }],
    ['negative price', { ticketPrice: -1 }],
    ['fractional price', { ticketPrice: 10.123 }],
  ])('rejects an update with %s', async (description, body) => {
    const admin = await createUser(`invalid-${description}`, 'admin');
    const event = await createEvent(`invalid-${description}`);
    const response = await updateEvent(admin, event._id, body);

    expect(response.status).toBe(400);
  });

  it('rejects an empty update body', async () => {
    const admin = await createUser('empty-body', 'admin');
    const event = await createEvent('empty-body');
    const response = await updateEvent(admin, event._id, {});

    expect(response.status).toBe(400);
  });
});
