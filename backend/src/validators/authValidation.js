const validator = require('validator');
const HttpError = require('../utils/HttpError');

function invalidInput(code, message) {
  throw new HttpError(400, code, message);
}

function validateRegistrationInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    invalidInput('INVALID_REQUEST_BODY', 'Request body must be an object.');
  }

  if (Object.prototype.hasOwnProperty.call(body, 'role')) {
    invalidInput('ROLE_NOT_ALLOWED', 'Role cannot be assigned during registration.');
  }

  if (typeof body.name !== 'string') {
    invalidInput('NAME_REQUIRED', 'Name is required.');
  }

  const name = body.name.trim();
  if (!name) {
    invalidInput('NAME_REQUIRED', 'Name cannot be empty.');
  }

  if (typeof body.email !== 'string') {
    invalidInput('EMAIL_REQUIRED', 'Email is required.');
  }

  const email = body.email.trim().toLowerCase();
  if (!validator.isEmail(email)) {
    invalidInput('INVALID_EMAIL', 'Email must be valid.');
  }

  if (typeof body.password !== 'string') {
    invalidInput('PASSWORD_REQUIRED', 'Password is required.');
  }

  if ([...body.password].length < 8) {
    invalidInput('PASSWORD_TOO_SHORT', 'Password must be at least eight characters.');
  }

  if (Buffer.byteLength(body.password, 'utf8') > 72) {
    invalidInput('PASSWORD_TOO_LONG', 'Password must not exceed 72 UTF-8 bytes.');
  }

  return { name, email, password: body.password };
}

function validateLoginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    invalidInput('INVALID_REQUEST_BODY', 'Request body must be an object.');
  }

  if (typeof body.email !== 'string') {
    invalidInput('EMAIL_REQUIRED', 'Email is required.');
  }

  const email = body.email.trim().toLowerCase();
  if (!validator.isEmail(email)) {
    invalidInput('INVALID_EMAIL', 'Email must be valid.');
  }

  if (typeof body.password !== 'string') {
    invalidInput('PASSWORD_REQUIRED', 'Password is required.');
  }

  if (body.password.length === 0) {
    invalidInput('PASSWORD_REQUIRED', 'Password is required.');
  }

  if (Buffer.byteLength(body.password, 'utf8') > 72) {
    invalidInput('PASSWORD_TOO_LONG', 'Password must not exceed 72 UTF-8 bytes.');
  }

  return { email, password: body.password };
}

module.exports = { validateLoginInput, validateRegistrationInput };
