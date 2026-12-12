const bcrypt = require('bcrypt');
const User = require('../src/models/User');
const { seedAdmin } = require('../src/services/adminSeedService');
const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const emailPrefix = `admin-seed-red-${process.pid}-${Date.now()}`;
const validPassword = 'AdminSeedPassword10';
let testDatabaseReady = false;

function adminInput(suffix) {
  return {
    name: `Seeded Admin ${suffix}`,
    email: `${emailPrefix}-${suffix}@example.com`,
    password: validPassword,
  };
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

describe('admin seed service', () => {
  it('creates an admin and returns only safe user information', async () => {
    const input = adminInput('success');
    const result = await seedAdmin(input);

    expect(result).toEqual({
      created: true,
      user: {
        id: expect.any(String),
        name: input.name,
        email: input.email,
        role: 'admin',
      },
    });
    expect(result.user).not.toHaveProperty('password');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it.each(['name', 'email', 'password'])('rejects missing %s configuration', async (field) => {
    const input = adminInput(`missing-${field}`);
    delete input[field];

    await expect(seedAdmin(input)).rejects.toMatchObject({ statusCode: 400 });
  });

  it.each([
    ['invalid email', { email: 'not-an-email' }],
    ['short password', { password: 'short' }],
    ['password over 72 UTF-8 bytes', { password: '\u00e9'.repeat(37) }],
  ])('rejects %s', async (description, override) => {
    const input = { ...adminInput(`invalid-${description}`), ...override };

    await expect(seedAdmin(input)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('does not create another account or replace an existing admin password on rerun', async () => {
    const input = adminInput('idempotent');
    const first = await seedAdmin(input);
    const storedBefore = await User.findById(first.user.id).select('+passwordHash');
    const second = await seedAdmin({ ...input, password: 'DifferentAdminPass20' });
    const storedAfter = await User.findById(first.user.id).select('+passwordHash');

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(await User.countDocuments({ email: input.email })).toBe(1);
    expect(storedAfter.passwordHash).toBe(storedBefore.passwordHash);
    await expect(bcrypt.compare(input.password, storedAfter.passwordHash)).resolves.toBe(true);
  });

  it('does not promote an existing customer', async () => {
    const input = adminInput('customer-conflict');
    const customerPasswordHash = await bcrypt.hash('ExistingCustomerPass10', 10);
    const customer = await new User({
      name: input.name,
      email: input.email,
      passwordHash: customerPasswordHash,
      role: 'customer',
    }).save();

    await expect(seedAdmin(input)).rejects.toMatchObject({ statusCode: 409 });

    const unchangedCustomer = await User.findById(customer._id).select('+passwordHash');
    expect(unchangedCustomer.role).toBe('customer');
    expect(unchangedCustomer.passwordHash).toBe(customerPasswordHash);
  });

  it('stores the admin password as a bcrypt hash using cost 10', async () => {
    const input = adminInput('password-hash');
    const result = await seedAdmin(input);
    const storedAdmin = await User.findById(result.user.id).select('+passwordHash');

    expect(storedAdmin.passwordHash).not.toBe(input.password);
    expect(bcrypt.getRounds(storedAdmin.passwordHash)).toBe(10);
    await expect(bcrypt.compare(input.password, storedAdmin.passwordHash)).resolves.toBe(true);
  });
});
