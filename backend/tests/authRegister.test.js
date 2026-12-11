const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const emailPrefix = `register-red-${process.pid}-${Date.now()}`;
const validPassword = 'RegistrationPass10';
let testDatabaseReady = false;

function registrationBody(suffix) {
  return {
    name: 'Registration Test Customer',
    email: `${emailPrefix}-${suffix}@example.com`,
    password: validPassword,
  };
}

function register(body) {
  return request(app).post('/api/auth/register').send(body);
}

async function createExistingUser(email) {
  const passwordHash = await bcrypt.hash('ExistingTestPass10', 10);

  return new User({
    name: 'Existing Test User',
    email,
    passwordHash,
  }).save();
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
});

describe('POST /api/auth/register', () => {
  it('creates a customer and returns safe user information', async () => {
    const body = registrationBody('success');
    const response = await register(body);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: body.name,
      email: body.email,
      role: 'customer',
    });
  });

  it('rejects a missing name', async () => {
    const body = registrationBody('missing-name');
    delete body.name;

    const response = await register(body);

    expect(response.status).toBe(400);
  });

  it.each(['', '   '])('rejects an empty or whitespace-only name', async (name) => {
    const response = await register({
      ...registrationBody(`empty-name-${name.length}`),
      name,
    });

    expect(response.status).toBe(400);
  });

  it('rejects a missing email', async () => {
    const body = registrationBody('missing-email');
    delete body.email;

    const response = await register(body);

    expect(response.status).toBe(400);
  });

  it('rejects an invalid email format', async () => {
    const response = await register({
      ...registrationBody('invalid-email'),
      email: 'not-an-email',
    });

    expect(response.status).toBe(400);
  });

  it('rejects a missing password', async () => {
    const body = registrationBody('missing-password');
    delete body.password;

    const response = await register(body);

    expect(response.status).toBe(400);
  });

  it('rejects a password shorter than eight characters', async () => {
    const response = await register({
      ...registrationBody('short-password'),
      password: '1234567',
    });

    expect(response.status).toBe(400);
  });

  it('rejects a password longer than 72 UTF-8 bytes', async () => {
    const password = '\u00e9'.repeat(37);
    expect(Buffer.byteLength(password, 'utf8')).toBeGreaterThan(72);

    const response = await register({
      ...registrationBody('long-password'),
      password,
    });

    expect(response.status).toBe(400);
  });

  it('normalizes the email before storing and returning it', async () => {
    const email = `${emailPrefix}-normalized@example.com`;
    const response = await register({
      ...registrationBody('normalized'),
      email: `  ${email.toUpperCase()}  `,
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe(email);
    await expect(User.exists({ email })).resolves.not.toBeNull();
  });

  it('returns 409 when the email already exists', async () => {
    const body = registrationBody('duplicate-email');
    await createExistingUser(body.email);

    const response = await register(body);

    expect(response.status).toBe(409);
  });

  it('returns 409 when the normalized email already exists', async () => {
    const email = `${emailPrefix}-duplicate-normalized@example.com`;
    await createExistingUser(email);

    const response = await register({
      ...registrationBody('duplicate-normalized'),
      email: `  ${email.toUpperCase()}  `,
    });

    expect(response.status).toBe(409);
  });

  it('creates only one account for concurrent duplicate registrations', async () => {
    const body = registrationBody('concurrent-duplicate');
    const responses = await Promise.all([register(body), register(body)]);
    const accountCount = await User.countDocuments({ email: body.email });
    const statuses = responses.map((response) => response.status).sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409]);
    expect(accountCount).toBe(1);
  });

  it('rejects a request containing a role field', async () => {
    const body = {
      ...registrationBody('role-field'),
      role: 'admin',
    };

    const response = await register(body);

    expect(response.status).toBe(400);
    await expect(User.countDocuments({ email: body.email })).resolves.toBe(0);
  });

  it('assigns the customer role to a registered user', async () => {
    const body = registrationBody('customer-role');
    const response = await register(body);

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('customer');
  });

  it('stores the password as a bcrypt hash', async () => {
    const body = registrationBody('hashed-password');
    const response = await register(body);
    expect(response.status).toBe(201);

    const user = await User.findOne({ email: body.email }).select('+passwordHash');

    expect(user).not.toBeNull();
    expect(user.passwordHash).not.toBe(body.password);
    await expect(bcrypt.compare(body.password, user.passwordHash)).resolves.toBe(true);
  });

  it('omits plaintext password and passwordHash from the response', async () => {
    const body = registrationBody('safe-response');
    const response = await register(body);

    expect(response.status).toBe(201);
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it.each([
    ['name', 42],
    ['email', 42],
    ['password', ['not', 'a', 'string']],
  ])('returns 400 when %s has an invalid type', async (field, value) => {
    const body = {
      ...registrationBody(`invalid-type-${field}`),
      [field]: value,
    };

    const response = await register(body);

    expect(response.status).toBe(400);
  });
});
