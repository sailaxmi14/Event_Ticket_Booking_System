const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const HttpError = require('../utils/HttpError');
const {
  validateBookingId,
  validateEventId,
  validateTickets,
} = require('../validators/bookingValidation');

function priceToCents(price) {
  const cents = Math.round(Number(price) * 100);
  if (!Number.isSafeInteger(cents)) {
    throw new HttpError(400, 'INVALID_TICKET_PRICE', 'Ticket price is outside the supported range.');
  }
  return cents;
}

function centsToAmount(cents) {
  return Number((cents / 100).toFixed(2));
}

function bookingResponse(booking) {
  return {
    id: booking._id.toString(),
    eventId: booking.eventId.toString(),
    tickets: booking.tickets,
    unitPrice: Number(booking.unitPrice.toString()),
    totalPrice: Number(booking.totalPrice.toString()),
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
  };
}

async function isTransientTransactionError(error) {
  return Boolean(
    error &&
    (
      error.hasErrorLabel?.('TransientTransactionError') ||
      error.code === 112 ||
      error.code === 244
    ),
  );
}

async function bookTickets(eventId, userId, body) {
  validateEventId(eventId);
  const tickets = validateTickets(body);

  const session = await mongoose.startSession();
  let result;

  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        await session.withTransaction(
          async () => {
            const event = await Event.findOneAndUpdate(
              {
                _id: eventId,
                dateTime: { $gt: new Date() },
                availableSeats: { $gte: tickets },
              },
              { $inc: { availableSeats: -tickets } },
              {
                session,
                returnDocument: 'after',
                runValidators: true,
              },
            );

            if (!event) {
              const existing = await Event.findById(eventId).session(session);
              if (!existing) {
                throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
              }
              throw new HttpError(
                409,
                'EVENT_NOT_BOOKABLE',
                existing.dateTime <= new Date() || existing.availableSeats < tickets
                  ? 'Event is not bookable or does not have enough seats.'
                  : 'Event inventory changed; please retry.',
              );
            }

            const unitCents = priceToCents(event.ticketPrice);
            const totalCents = unitCents * tickets;
            if (!Number.isSafeInteger(totalCents)) {
              throw new HttpError(400, 'INVALID_TOTAL_PRICE', 'Booking total is outside the supported range.');
            }

            const created = await Booking.create(
              [{
                userId,
                eventId: event._id,
                tickets,
                unitPrice: centsToAmount(unitCents),
                totalPrice: centsToAmount(totalCents),
                status: 'confirmed',
                bookedAt: new Date(),
                cancelledAt: null,
              }],
              { session },
            );

            result = bookingResponse(created[0]);
          },
          {
            readPreference: 'primary',
          },
        );
        break;
      } catch (error) {
        if (await isTransientTransactionError(error) && attempt < 4) {
          continue;
        }
        throw error;
      }
    }
  } finally {
    await session.endSession();
  }

  return result;
}

async function addSeats(eventId, body) {
  validateEventId(eventId);
  const seats = require('../validators/bookingValidation').validateSeats(body);

  if (!Number.isSafeInteger(seats) || !Number.isSafeInteger(seats + 1)) {
    throw new HttpError(400, 'INVALID_SEAT_QUANTITY', 'seats must be safe integer value.');
  }

  const event = await Event.findOneAndUpdate(
    { _id: eventId, availableSeats: { $lte: Number.MAX_SAFE_INTEGER - seats } },
    { $inc: { availableSeats: seats } },
    { runValidators: true, returnDocument: 'after' },
  );
  if (!event) {
    const existing = await Event.findById(eventId);
    if (!existing) {
      throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
    }
    throw new HttpError(400, 'INVALID_AVAILABLE_SEATS', 'Seat addition would exceed the safe inventory limit.');
  }

  return require('./eventService').eventResponse(event);
}

async function getMyBookings(userId) {
  const bookings = await Booking.find({ userId })
    .populate('eventId', 'eventCode name venue category dateTime')
    .sort({ bookedAt: -1 })
    .lean();

  return bookings.map((booking) => ({
    id: booking._id.toString(),
    event: booking.eventId ? {
      id: booking.eventId._id.toString(),
      eventCode: booking.eventId.eventCode,
      name: booking.eventId.name,
      venue: booking.eventId.venue,
      category: booking.eventId.category,
      dateTime: booking.eventId.dateTime,
    } : null,
    tickets: booking.tickets,
    unitPrice: Number(booking.unitPrice.toString()),
    totalPrice: Number(booking.totalPrice.toString()),
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
  }));
}

async function cancelBooking(bookingId, userId) {
  const { validateBookingId } = require('../validators/bookingValidation');
  validateBookingId(bookingId);

  const existing = await Booking.findById(bookingId);
  if (!existing) {
    throw new HttpError(404, 'BOOKING_NOT_FOUND', 'Booking was not found.');
  }
  if (existing.userId.toString() !== userId.toString()) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the booking owner may cancel it.');
  }
  if (existing.status === 'cancelled') {
    throw new HttpError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled.');
  }

  const session = await mongoose.startSession();
  let cancelled;
  try {
    await session.withTransaction(
      async () => {
        const confirmed = await Booking.findOneAndUpdate(
          { _id: bookingId, userId, status: 'confirmed' },
          { $set: { status: 'cancelled', cancelledAt: new Date() } },
          { session, returnDocument: 'after' },
        );
        if (!confirmed) {
          throw new HttpError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled.');
        }

        const event = await Event.findOneAndUpdate(
          {
            _id: confirmed.eventId,
            dateTime: { $gt: new Date() },
            availableSeats: { $lte: Number.MAX_SAFE_INTEGER - confirmed.tickets },
          },
          { $inc: { availableSeats: confirmed.tickets } },
          { session, returnDocument: 'after' },
        );
        if (!event) {
          throw new HttpError(409, 'BOOKING_CANNOT_BE_CANCELLED', 'Booking can no longer be cancelled.');
        }

        cancelled = {
          id: confirmed._id.toString(),
          tickets: confirmed.tickets,
          unitPrice: Number(confirmed.unitPrice.toString()),
          totalPrice: Number(confirmed.totalPrice.toString()),
          status: confirmed.status,
          cancelledAt: confirmed.cancelledAt,
        };
      },
      { readPreference: 'primary' },
    );
  } finally {
    await session.endSession();
  }

  return cancelled;
}

module.exports = { addSeats, bookTickets, cancelBooking, getMyBookings };
