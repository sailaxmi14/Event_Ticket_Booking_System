const HttpError = require('../utils/HttpError');

function validateCustomerId(id) {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) {
    throw new HttpError(400, 'INVALID_USER_ID', 'Customer ID is invalid.');
  }
}

module.exports = { validateCustomerId };
