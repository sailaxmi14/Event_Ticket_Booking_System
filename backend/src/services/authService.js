const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const { hashPassword } = require('../utils/password');
const { validateRegistrationInput } = require('../validators/authValidation');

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

module.exports = { registerUser };
