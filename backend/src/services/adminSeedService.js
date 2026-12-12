const validator = require('validator');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const { hashPassword } = require('../utils/password');

function validateAdminSeedInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'INVALID_ADMIN_CONFIGURATION', 'Admin configuration is invalid.');
  }

  if (typeof input.name !== 'string' || !input.name.trim()) {
    throw new HttpError(400, 'ADMIN_NAME_REQUIRED', 'ADMIN_NAME must be configured.');
  }

  if (typeof input.email !== 'string') {
    throw new HttpError(400, 'ADMIN_EMAIL_REQUIRED', 'ADMIN_EMAIL must be configured.');
  }

  const email = input.email.trim().toLowerCase();
  if (!validator.isEmail(email)) {
    throw new HttpError(400, 'INVALID_ADMIN_EMAIL', 'ADMIN_EMAIL must be valid.');
  }

  if (typeof input.password !== 'string' || [...input.password].length < 8) {
    throw new HttpError(400, 'ADMIN_PASSWORD_TOO_SHORT', 'ADMIN_PASSWORD must be at least eight characters.');
  }

  if (Buffer.byteLength(input.password, 'utf8') > 72) {
    throw new HttpError(400, 'ADMIN_PASSWORD_TOO_LONG', 'ADMIN_PASSWORD must not exceed 72 UTF-8 bytes.');
  }

  return {
    name: input.name.trim(),
    email,
    password: input.password,
  };
}

function safeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function existingAccountResult(user) {
  if (user.role !== 'admin') {
    throw new HttpError(
      409,
      'ADMIN_EMAIL_CONFLICT',
      'An account already uses ADMIN_EMAIL and was not changed.',
    );
  }

  return { created: false, user: safeUser(user) };
}

async function seedAdmin(input) {
  const admin = validateAdminSeedInput(input);

  await User.init();
  const existingUser = await User.findOne({ email: admin.email });
  if (existingUser) {
    return existingAccountResult(existingUser);
  }

  const passwordHash = await hashPassword(admin.password);
  try {
    const user = await User.create({
      name: admin.name,
      email: admin.email,
      passwordHash,
      role: 'admin',
    });

    return { created: true, user: safeUser(user) };
  } catch (error) {
    if (!error || error.code !== 11000) {
      throw error;
    }

    const concurrentUser = await User.findOne({ email: admin.email });
    if (!concurrentUser) {
      throw error;
    }

    return existingAccountResult(concurrentUser);
  }
}

module.exports = { seedAdmin, validateAdminSeedInput };
