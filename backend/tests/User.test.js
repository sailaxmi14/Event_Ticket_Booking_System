const {
  closeTestDatabase,
  connectTestDatabase,
  deleteTestUsers,
} = require('./helpers/testDatabase');

const emailPrefix = `user-red-${process.pid}-${Date.now()}`;
let User;

function validUserData(suffix) {
  return {
    name: 'Test User',
    email: `${emailPrefix}-${suffix}@example.com`,
    passwordHash: 'test-hash-placeholder',
  };
}

async function expectValidationError(user, field) {
  await expect(user.validate()).rejects.toHaveProperty(`errors.${field}`);
}

beforeAll(async () => {
  await connectTestDatabase();
  User = require('../src/models/User');
  await User.init();
});

afterEach(async () => {
  if (User) {
    await deleteTestUsers(User, emailPrefix);
  }
});

afterAll(async () => {
  if (User) {
    await deleteTestUsers(User, emailPrefix);
  }
  await closeTestDatabase();
});

describe('User model', () => {
  it('accepts valid user data', async () => {
    const user = new User(validUserData('valid'));

    await expect(user.validate()).resolves.toBeUndefined();
  });

  it('requires a name', async () => {
    const { name, ...data } = validUserData('missing-name');

    await expectValidationError(new User(data), 'name');
  });

  it('requires an email', async () => {
    const { email, ...data } = validUserData('missing-email');

    await expectValidationError(new User(data), 'email');
  });

  it('rejects an invalid email', async () => {
    const user = new User({
      ...validUserData('invalid-email'),
      email: 'not-an-email',
    });

    await expectValidationError(user, 'email');
  });

  it('normalizes email by trimming whitespace and lowercasing it', async () => {
    const user = new User({
      ...validUserData('normalized'),
      email: `  ${emailPrefix}-Normalized@EXAMPLE.COM  `,
    });

    await user.validate();

    expect(user.email).toBe(`${emailPrefix}-normalized@example.com`);
  });

  it('requires a password hash', async () => {
    const { passwordHash, ...data } = validUserData('missing-hash');

    await expectValidationError(new User(data), 'passwordHash');
  });

  it('defaults the role to customer', () => {
    const user = new User(validUserData('default-role'));

    expect(user.role).toBe('customer');
  });

  it('accepts the admin role', async () => {
    const user = new User({
      ...validUserData('admin'),
      role: 'admin',
    });

    await expect(user.validate()).resolves.toBeUndefined();
  });

  it('rejects roles other than customer or admin', async () => {
    const user = new User({
      ...validUserData('invalid-role'),
      role: 'superuser',
    });

    await expectValidationError(user, 'role');
  });

  it('rejects duplicate normalized emails at the database level', async () => {
    const email = `${emailPrefix}-duplicate@example.com`;
    const firstUser = new User({
      ...validUserData('duplicate-first'),
      email: `  ${email.toUpperCase()}  `,
    });
    const secondUser = new User({
      ...validUserData('duplicate-second'),
      email,
    });

    await firstUser.save();

    await expect(secondUser.save()).rejects.toMatchObject({ code: 11000 });
  });

  it('initializes a unique database index on email', async () => {
    const indexes = await User.collection.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: { email: 1 },
          unique: true,
        }),
      ]),
    );
  });

  it('excludes passwordHash from normal query results', async () => {
    const user = await new User(validUserData('hidden-hash')).save();
    const queriedUser = await User.findById(user._id);

    expect(queriedUser.passwordHash).toBeUndefined();
  });
});
