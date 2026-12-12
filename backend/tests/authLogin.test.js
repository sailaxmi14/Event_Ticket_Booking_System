const { randomBytes } = require('crypto');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const originalJwtSecret = process.env.JWT_SECRET;
const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
const testJwtSecret = randomBytes(32).toString('base64url');
process.env.JWT_SECRET = testJwtSecret;
delete process.env.JWT_EXPIRES_IN;

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

const emailPrefix = `login-red-${process.pid}-${Date.now()}`;
const validPassword = 'LoginTestPassword10';
let testDatabaseReady = false;

function login(body) {
  return request(app).post('/api/auth/login').send(body);
}

async function createLoginUser(suffix, role = 'customer') {
  const user = await new User({
    name: 'Login Test User',
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: await bcrypt.hash(validPassword, 10),
    role,
  }).save();

  return { user, password: validPassword };
}

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
  testDatabaseReady = true;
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

  if (originalJwtExpiresIn === undefined) {
    delete process.env.JWT_EXPIRES_IN;
  } else {
    process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
  }
});

describe('POST /api/auth/login', () => {
  it('logs in a customer successfully', async () => {
    const { user, password } = await createLoginUser('customer-success');

    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: 'customer',
    });
    expect(typeof response.body.token).toBe('string');
  });

  it('logs in an admin successfully', async () => {
    const { user, password } = await createLoginUser('admin-success', 'admin');

    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('admin');
  });

  it('rejects a missing email', async () => {
    const response = await login({ password: validPassword });

    expect(response.status).toBe(400);
  });

  it('rejects an invalid email format', async () => {
    const response = await login({ email: 'not-an-email', password: validPassword });

    expect(response.status).toBe(400);
  });

  it('rejects a missing password', async () => {
    const user = await createLoginUser('missing-password');
    const response = await login({ email: user.user.email });

    expect(response.status).toBe(400);
  });

  it('rejects an empty password', async () => {
    const user = await createLoginUser('empty-password');
    const response = await login({ email: user.user.email, password: '' });

    expect(response.status).toBe(400);
  });

  it('rejects passwords exceeding 72 UTF-8 bytes', async () => {
    const response = await login({
      email: `${emailPrefix}-long-password@example.com`,
      password: '\u00e9'.repeat(37),
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('PASSWORD_TOO_LONG');
  });

  it.each([
    ['email', 42],
    ['password', ['not', 'a', 'string']],
  ])('rejects a login request with an invalid %s type', async (field, value) => {
    const body = { email: `${emailPrefix}-invalid-type@example.com`, password: validPassword };
    body[field] = value;

    const response = await login(body);

    expect(response.status).toBe(400);
  });

  it('normalizes email before looking up the user', async () => {
    const { user, password } = await createLoginUser('email-normalization');
    const response = await login({
      email: `  ${user.email.toUpperCase()}  `,
      password,
    });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(user.email);
  });

  it('returns 401 for an incorrect password', async () => {
    const { user } = await createLoginUser('incorrect-password');
    const response = await login({ email: user.email, password: 'WrongLoginPassword10' });

    expect(response.status).toBe(401);
  });

  it('returns 401 for an unknown email', async () => {
    const response = await login({
      email: `${emailPrefix}-unknown@example.com`,
      password: validPassword,
    });

    expect(response.status).toBe(401);
  });

  it('returns identical errors for an incorrect password and unknown email', async () => {
    const { user } = await createLoginUser('same-error');
    const wrongPassword = await login({ email: user.email, password: 'WrongLoginPassword10' });
    const unknownEmail = await login({
      email: `${emailPrefix}-same-error-unknown@example.com`,
      password: validPassword,
    });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('returns a valid JWT after successful login', async () => {
    const { user, password } = await createLoginUser('valid-jwt');
    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    expect(() => jwt.verify(response.body.token, testJwtSecret, { algorithms: ['HS256'] })).not.toThrow();
  });

  it('includes the authenticated user identifier in the JWT subject', async () => {
    const { user, password } = await createLoginUser('jwt-subject');
    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    const payload = jwt.verify(response.body.token, testJwtSecret, { algorithms: ['HS256'] });
    expect(payload.sub).toBe(user._id.toString());
  });

  it('signs the JWT using HS256', async () => {
    const { user, password } = await createLoginUser('jwt-algorithm');
    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    const decoded = jwt.decode(response.body.token, { complete: true });
    expect(decoded.header.alg).toBe('HS256');
  });

  it('sets the default JWT expiration to one hour', async () => {
    const { user, password } = await createLoginUser('jwt-expiration');
    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    const payload = jwt.verify(response.body.token, testJwtSecret, { algorithms: ['HS256'] });
    expect(payload.exp - payload.iat).toBe(60 * 60);
  });

  it('uses a configured JWT expiration duration', async () => {
    const previousJwtExpiresIn = process.env.JWT_EXPIRES_IN;
    process.env.JWT_EXPIRES_IN = '15m';

    try {
      const { user, password } = await createLoginUser('configured-jwt-expiration');
      const response = await login({ email: user.email, password });

      expect(response.status).toBe(200);
      const payload = jwt.verify(response.body.token, testJwtSecret, { algorithms: ['HS256'] });
      expect(payload.exp - payload.iat).toBe(15 * 60);
    } finally {
      if (previousJwtExpiresIn === undefined) {
        delete process.env.JWT_EXPIRES_IN;
      } else {
        process.env.JWT_EXPIRES_IN = previousJwtExpiresIn;
      }
    }
  });

  it('omits password and passwordHash from the response', async () => {
    const { user, password } = await createLoginUser('safe-response');
    const response = await login({ email: user.email, password });

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('does not return a JWT for a failed login', async () => {
    const { user } = await createLoginUser('no-token-on-failure');
    const response = await login({ email: user.email, password: 'WrongLoginPassword10' });

    expect(response.status).toBe(401);
    expect(response.body).not.toHaveProperty('token');
  });
});
