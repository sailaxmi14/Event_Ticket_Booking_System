const { randomBytes } = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const User = require('../src/models/User');
const authenticate = require('../src/middleware/authenticate');
const requireAdmin = require('../src/middleware/requireAdmin');
const { errorHandler } = require('../src/middleware/errorHandler');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const originalJwtSecret = process.env.JWT_SECRET;
const testJwtSecret = randomBytes(32).toString('base64url');
process.env.JWT_SECRET = testJwtSecret;

const emailPrefix = `require-admin-red-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

function createApp() {
  const app = express();

  app.get('/admin', authenticate, requireAdmin, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  app.get('/admin-only', requireAdmin, (req, res) => {
    res.status(200).json({ status: 'ok' });
  });
  app.use(errorHandler);

  return app;
}

function signToken(user, role) {
  return jwt.sign(
    { role },
    testJwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: '1h',
      subject: user._id.toString(),
    },
  );
}

async function createUser(suffix, role) {
  return new User({
    name: 'Authorization Test User',
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: 'test-only-password-hash',
    role,
  }).save();
}

let app;

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  testDatabaseReady = true;
  app = createApp();
});

afterEach(async () => {
  if (testDatabaseReady) {
    await deleteTestUsers(User, emailPrefix);
  }
});

afterAll(async () => {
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

describe('requireAdmin middleware', () => {
  it('rejects unauthenticated requests', async () => {
    const response = await request(app).get('/admin');

    expect(response.status).toBe(401);
  });

  it('returns 401 when no authenticated user is attached', async () => {
    const response = await request(app).get('/admin-only');

    expect(response.status).toBe(401);
  });

  it('forbids an authenticated customer', async () => {
    const customer = await createUser('customer', 'customer');
    const response = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${signToken(customer, 'customer')}`);

    expect(response.status).toBe(403);
  });

  it('allows an authenticated admin', async () => {
    const admin = await createUser('admin', 'admin');
    const response = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${signToken(admin, 'admin')}`);

    expect(response.status).toBe(200);
  });

  it('uses the current database role instead of a role claim in the JWT', async () => {
    const customer = await createUser('stale-admin-claim', 'customer');
    const admin = await createUser('stale-customer-claim', 'admin');
    const customerResponse = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${signToken(customer, 'admin')}`);
    const adminResponse = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${signToken(admin, 'customer')}`);

    expect(customerResponse.status).toBe(403);
    expect(adminResponse.status).toBe(200);
  });
});
