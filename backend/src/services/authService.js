const jwt = require('jsonwebtoken');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const { comparePassword, hashPassword } = require('../utils/password');
const {
  validateLoginInput,
  validateRegistrationInput,
} = require('../validators/authValidation');

async function registerUser(input) {
  const { name, email, password } = validateRegistrationInput(input);

  await User.init();
  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role: 'customer',
    });
  } catch (error) {
    if (error && error.code === 11000) {
      throw new HttpError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    }

    throw error;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function loginUser(input) {
  const { email, password } = validateLoginInput(input);
  const user = await User.findOne({ email }).select('+passwordHash');

  if (
    !user ||
    typeof user.passwordHash !== 'string' ||
    !(await comparePassword(password, user.passwordHash))
  ) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || !jwtSecret.trim()) {
    throw new HttpError(500, 'AUTH_CONFIGURATION_ERROR', 'Authentication service is unavailable.');
  }

  const token = jwt.sign(
    {},
    jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      subject: user._id.toString(),
    },
  );

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

module.exports = { loginUser, registerUser };
