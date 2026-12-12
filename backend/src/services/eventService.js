const Event = require('../models/Event');
const HttpError = require('../utils/HttpError');
const { validateCreateEventInput } = require('../validators/eventValidation');

function eventResponse(event) {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    ticketPrice: event.ticketPrice,
    availableSeats: event.availableSeats,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

async function createEvent(input) {
  const eventData = validateCreateEventInput(input);
  if (eventData.dateTime.getTime() <= Date.now()) {
    throw new HttpError(400, 'EVENT_DATE_NOT_FUTURE', 'Event must start in the future.');
  }

  await Event.init();
  try {
    const event = await Event.create(eventData);
    return eventResponse(event);
  } catch (error) {
    if (error && error.code === 11000) {
      throw new HttpError(409, 'EVENT_CODE_ALREADY_EXISTS', 'An event with this code already exists.');
    }

    throw error;
  }
}

async function listUpcomingEvents() {
  const events = await Event.find({ dateTime: { $gt: new Date() } }).sort({ dateTime: 1 });
  return events.map(eventResponse);
}

module.exports = { createEvent, eventResponse, listUpcomingEvents };
