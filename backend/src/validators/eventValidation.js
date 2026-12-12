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
const SEARCH_EVENT_FIELDS = [
  'name',
  'venue',
  'category',
  'startDate',
  'endDate',
  'minPrice',
  'maxPrice',
];
const UPDATE_EVENT_FIELDS = [
  'eventCode',
  'name',
  'venue',
  'category',
  'dateTime',
  'ticketPrice',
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

function validateUpdateEventInput(body) {
  assertObjectBody(body);
  assertAllowedFields(body, UPDATE_EVENT_FIELDS);
  if (Object.keys(body).length === 0) {
    invalidInput('EMPTY_EVENT_UPDATE', 'At least one event field must be provided.');
  }

  const updates = {};
  if (Object.prototype.hasOwnProperty.call(body, 'eventCode')) {
    updates.eventCode = requiredText(body, 'eventCode').toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    updates.name = requiredText(body, 'name');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'venue')) {
    updates.venue = requiredText(body, 'venue');
  }
  if (Object.prototype.hasOwnProperty.call(body, 'category')) {
    const category = requiredText(body, 'category');
    if (!EVENT_CATEGORIES.includes(category)) {
      invalidInput('INVALID_EVENT_CATEGORY', 'category must be supported.');
    }
    updates.category = category;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'dateTime')) {
    updates.dateTime = validDateTime(body.dateTime);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'ticketPrice')) {
    updates.ticketPrice = validTicketPrice(body.ticketPrice);
  }

  return updates;
}

function optionalSearchText(query, field) {
  if (!Object.prototype.hasOwnProperty.call(query, field)) {
    return undefined;
  }

  if (typeof query[field] !== 'string' || !query[field].trim()) {
    invalidInput('INVALID_EVENT_SEARCH', `${field} must be a non-empty string.`);
  }

  return query[field].trim();
}

function optionalSearchDate(query, field) {
  if (!Object.prototype.hasOwnProperty.call(query, field)) {
    return undefined;
  }

  if (typeof query[field] !== 'string' || !query[field].trim()) {
    invalidInput('INVALID_EVENT_SEARCH', `${field} must be a valid date string.`);
  }

  const date = new Date(query[field]);
  if (!Number.isFinite(date.getTime())) {
    invalidInput('INVALID_EVENT_SEARCH', `${field} must be a valid date string.`);
  }

  return date;
}

function optionalSearchPrice(query, field) {
  if (!Object.prototype.hasOwnProperty.call(query, field)) {
    return undefined;
  }

  const value = query[field];
  if (typeof value !== 'string' || !/^(?:\d+|\d*\.\d{1,2})$/.test(value)) {
    invalidInput('INVALID_EVENT_SEARCH', `${field} must be a nonnegative price.`);
  }

  const price = Number(value);
  if (!Number.isFinite(price)) {
    invalidInput('INVALID_EVENT_SEARCH', `${field} must be a nonnegative price.`);
  }

  return price;
}

function validateEventSearchQuery(query) {
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    invalidInput('INVALID_EVENT_SEARCH', 'Search filters must be query parameters.');
  }
  assertAllowedFields(query, SEARCH_EVENT_FIELDS);

  const name = optionalSearchText(query, 'name');
  const venue = optionalSearchText(query, 'venue');
  const category = optionalSearchText(query, 'category');
  if (category && !EVENT_CATEGORIES.includes(category)) {
    invalidInput('INVALID_EVENT_SEARCH', 'category must be supported.');
  }

  const startDate = optionalSearchDate(query, 'startDate');
  const endDate = optionalSearchDate(query, 'endDate');
  if (startDate && endDate && startDate > endDate) {
    invalidInput('INVALID_EVENT_SEARCH', 'startDate must not be after endDate.');
  }

  const minPrice = optionalSearchPrice(query, 'minPrice');
  const maxPrice = optionalSearchPrice(query, 'maxPrice');
  if (
    (minPrice !== undefined && Number(minPrice.toFixed(2)) !== minPrice) ||
    (maxPrice !== undefined && Number(maxPrice.toFixed(2)) !== maxPrice)
  ) {
    invalidInput('INVALID_EVENT_SEARCH', 'Prices must have at most two decimal places.');
  }
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    invalidInput('INVALID_EVENT_SEARCH', 'minPrice must not be greater than maxPrice.');
  }

  return { name, venue, category, startDate, endDate, minPrice, maxPrice };
}

module.exports = {
  EVENT_CATEGORIES,
  validateCreateEventInput,
  validateEventSearchQuery,
  validateUpdateEventInput,
};
