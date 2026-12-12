const mongoose = require('mongoose');
const HttpError = require('../utils/HttpError');

function validateEventId(id) {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'INVALID_EVENT_ID', 'Event ID is invalid.');
  }
}

function validateBookingId(id) {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'INVALID_BOOKING_ID', 'Booking ID is invalid.');
  }
}

function validateTickets(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof body.tickets !== 'number' ||
    !Number.isInteger(body.tickets) ||
    body.tickets <= 0 ||
    !Object.prototype.hasOwnProperty.call(body, 'tickets')
  ) {
    throw new HttpError(400, 'INVALID_TICKET_QUANTITY', 'tickets must be a positive whole number.');
  }

  return body.tickets;
}

function validateSeats(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof body.seats !== 'number' ||
    !Number.isInteger(body.seats) ||
    body.seats <= 0 ||
    !Object.prototype.hasOwnProperty.call(body, 'seats')
  ) {
    throw new HttpError(400, 'INVALID_SEAT_QUANTITY', 'seats must be a positive whole number.');
  }

  return body.seats;
}

module.exports = {
  validateBookingId,
  validateEventId,
  validateSeats,
  validateTickets,
};
