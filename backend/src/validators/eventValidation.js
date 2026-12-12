const HttpError = require('../utils/HttpError');

const EVENT_CATEGORIES = ['Concert', 'Conference', 'Sports', 'Theatre', 'Other'];
const CREATE_EVENT_FIELDS = [
  'eventCode',
  'name',
  'venue',
  'category',
  'dateTime',
  'ticketPrice',
  'availableSeats',
];

function invalidInput(code, message) {
  throw new HttpError(400, code, message);
}

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    invalidInput('INVALID_REQUEST_BODY', 'Request body must be an object.');
  }
}

function assertAllowedFields(body, allowedFields) {
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    invalidInput('UNEXPECTED_EVENT_FIELD', 'Request contains an unsupported event field.');
  }
}

function requiredText(body, field) {
  if (typeof body[field] !== 'string' || !body[field].trim()) {
    invalidInput('INVALID_EVENT_FIELD', `${field} is required.`);
  }

  return body[field].trim();
}

function validDateTime(value) {
  if (typeof value !== 'string') {
    invalidInput('INVALID_EVENT_DATE', 'dateTime must be a valid date string.');
  }

  const dateTime = new Date(value);
  if (!Number.isFinite(dateTime.getTime())) {
    invalidInput('INVALID_EVENT_DATE', 'dateTime must be a valid date string.');
  }

  return dateTime;
}

function validTicketPrice(value) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    Number(value.toFixed(2)) !== value
  ) {
    invalidInput(
      'INVALID_TICKET_PRICE',
      'ticketPrice must be a finite nonnegative number with at most two decimal places.',
    );
  }

  return value;
}

function validAvailableSeats(value) {
  if (!Number.isInteger(value) || value < 0) {
    invalidInput('INVALID_AVAILABLE_SEATS', 'availableSeats must be a nonnegative whole number.');
  }

  return value;
}

function validateCreateEventInput(body) {
  assertObjectBody(body);
  assertAllowedFields(body, CREATE_EVENT_FIELDS);

  const eventCode = requiredText(body, 'eventCode').toUpperCase();
  const name = requiredText(body, 'name');
  const venue = requiredText(body, 'venue');
  const category = requiredText(body, 'category');
  if (!EVENT_CATEGORIES.includes(category)) {
    invalidInput('INVALID_EVENT_CATEGORY', 'category must be supported.');
  }

  return {
    eventCode,
    name,
    venue,
    category,
    dateTime: validDateTime(body.dateTime),
    ticketPrice: validTicketPrice(body.ticketPrice),
    availableSeats: validAvailableSeats(body.availableSeats),
  };
}

module.exports = {
  EVENT_CATEGORIES,
  validateCreateEventInput,
};
