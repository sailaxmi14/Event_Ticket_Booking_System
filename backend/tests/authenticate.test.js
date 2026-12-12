const { randomBytes } = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const User = require('../src/models/User');
const authenticate = require('../src/middleware/authenticate');
const { errorHandler } = require('../src/middleware/errorHandler');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const originalJwtSecret = process.env.JWT_SECRET;
const testJwtSecret = randomBytes(32).toString('base64url');
process.env.JWT_SECRET = testJwtSecret;

const emailPrefix = `authenticate-red-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

function createApp() {
  const app = express();

  app.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  app.use(errorHandler);

  return app;
}

function signToken(payload, options = {}) {
  return jwt.sign(payload, options.secret || testJwtSecret, {
    algorithm: options.algorithm || 'HS256',
    expiresIn: options.expiresIn || '1h',
  });
}

async function createUser(suffix, role = 'customer') {
  return new User({
    name: 'Authentication Test User',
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

describe('authenticate middleware', () => {
  it('rejects a missing Authorization header', async () => {
    const response = await request(app).get('/protected');

    expect(response.status).toBe(401);
  });

  it('rejects an invalid Authorization header format', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Basic invalid-token');

    expect(response.status).toBe(401);
  });

  it('rejects a Bearer header without a token', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer');

    expect(response.status).toBe(401);
  });

  it('rejects an invalid JWT', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer not-a-jwt');

    expect(response.status).toBe(401);
  });

  it('rejects an expired JWT', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({}, { expiresIn: '-1s' })}`);

    expect(response.status).toBe(401);
  });

  it('rejects a JWT signed with an incorrect secret', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({}, { secret: 'incorrect-test-secret' })}`);

    expect(response.status).toBe(401);
  });

  it('rejects a JWT using an unauthorized algorithm', async () => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({}, { algorithm: 'HS384' })}`);

    expect(response.status).toBe(401);
  });

  it.each([
    ['missing', {}],
    ['invalid', { sub: 'not-an-object-id' }],
  ])('rejects a JWT with a %s subject', async (description, payload) => {
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken(payload)}`);

    expect(response.status).toBe(401);
  });

  it('rejects a JWT belonging to a nonexistent user', async () => {
    const missingUserId = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({ sub: missingUserId })}`);

    expect(response.status).toBe(401);
  });

  it('allows access with a valid JWT', async () => {
    const user = await createUser('valid-token');
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({ sub: user._id.toString() })}`);

    expect(response.status).toBe(200);
  });

  it('attaches the authenticated user information to the request', async () => {
    const user = await createUser('request-user');
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({ sub: user._id.toString() })}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    });
  });

  it('does not attach the password hash to authenticated user information', async () => {
    const user = await createUser('safe-request-user');
    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${signToken({ sub: user._id.toString() })}`);

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });
});
