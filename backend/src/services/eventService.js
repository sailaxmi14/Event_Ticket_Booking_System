const Event = require('../models/Event');
const HttpError = require('../utils/HttpError');
const {
  validateCreateEventInput,
  validateEventSearchQuery,
  validateUpdateEventInput,
} = require('../validators/eventValidation');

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

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function searchEvents(query) {
  const filters = validateEventSearchQuery(query);
  const dateTime = { $gt: new Date() };
  const mongoFilter = { dateTime };

  if (filters.name) {
    mongoFilter.name = { $regex: escapeRegExp(filters.name), $options: 'i' };
  }
  if (filters.venue) {
    mongoFilter.venue = { $regex: escapeRegExp(filters.venue), $options: 'i' };
  }
  if (filters.category) {
    mongoFilter.category = filters.category;
  }
  if (filters.startDate) {
    dateTime.$gte = filters.startDate;
  }
  if (filters.endDate) {
    dateTime.$lte = filters.endDate;
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    mongoFilter.ticketPrice = {};
    if (filters.minPrice !== undefined) {
      mongoFilter.ticketPrice.$gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      mongoFilter.ticketPrice.$lte = filters.maxPrice;
    }
  }

  const events = await Event.find(mongoFilter).sort({ dateTime: 1 });
  return events.map(eventResponse);
}

function validateEventId(id) {
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) {
    throw new HttpError(400, 'INVALID_EVENT_ID', 'Event ID is invalid.');
  }
}

async function updateEvent(id, input) {
  validateEventId(id);
  const updates = validateUpdateEventInput(input);

  try {
    const event = await Event.findByIdAndUpdate(id, updates, {
      runValidators: true,
      returnDocument: 'after',
    });
    if (!event) {
      throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
    }

    return eventResponse(event);
  } catch (error) {
    if (error && error.code === 11000) {
      throw new HttpError(409, 'EVENT_CODE_ALREADY_EXISTS', 'An event with this code already exists.');
    }
    if (error instanceof HttpError) {
      throw error;
    }
    if (error && (error.name === 'ValidationError' || error.name === 'CastError')) {
      throw new HttpError(400, 'INVALID_EVENT_UPDATE', 'Event update contains invalid fields.');
    }

    throw error;
  }
}

async function deleteEvent(id) {
  validateEventId(id);

  const event = await Event.findByIdAndDelete(id);
  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }
}

module.exports = {
  createEvent,
  deleteEvent,
  eventResponse,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
};
