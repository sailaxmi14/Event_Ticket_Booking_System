jest.mock('../src/models/Event', () => ({
  find: jest.fn(),
}));

jest.mock('../src/models/Booking', () => ({
  find: jest.fn(),
}));

const mongoose = require('mongoose');
const Event = require('../src/models/Event');
const Booking = require('../src/models/Booking');
const { listUpcomingEvents, searchEvents } = require('../src/services/eventService');
const { getMyBookings } = require('../src/services/bookingService');

function createQuery(result) {
  return {
    sort: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

function eventDocument(overrides = {}) {
  const now = new Date('2027-01-02T03:04:05.000Z');
  return {
    _id: new mongoose.Types.ObjectId(),
    eventCode: 'EVT-READ-1',
    name: 'Read Query Concert',
    venue: 'City Hall',
    category: 'Concert',
    dateTime: new Date('2027-02-02T03:04:05.000Z'),
    ticketPrice: 55.5,
    availableSeats: 9,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('read query hydration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses a lean query for upcoming events without changing the event response', async () => {
    const event = eventDocument();
    const query = createQuery([event]);
    Event.find.mockReturnValue(query);

    const result = await listUpcomingEvents();

    expect(query.lean).toHaveBeenCalledTimes(1);
    expect(result).toEqual([{
      id: event._id.toString(),
      eventCode: 'EVT-READ-1',
      name: 'Read Query Concert',
      venue: 'City Hall',
      category: 'Concert',
      dateTime: '2027-02-02T03:04:05.000Z',
      ticketPrice: 55.5,
      availableSeats: 9,
      createdAt: event.createdAt,
      updatedAt: event.updatedAt,
    }]);
  });

  it('uses a lean query for event search without changing its response', async () => {
    const event = eventDocument();
    const query = createQuery([event]);
    Event.find.mockReturnValue(query);

    const result = await searchEvents({ name: 'concert' });

    expect(query.lean).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(event._id.toString());
    expect(result[0].dateTime).toBe('2027-02-02T03:04:05.000Z');
  });

  it('uses a lean populated query for My Bookings and preserves booking snapshots', async () => {
    const eventId = new mongoose.Types.ObjectId();
    const bookingId = new mongoose.Types.ObjectId();
    const dateTime = new Date('2027-02-02T03:04:05.000Z');
    const bookedAt = new Date('2027-01-02T03:04:05.000Z');
    const cancelledAt = null;
    const query = createQuery([{
      _id: bookingId,
      eventId: {
        _id: eventId,
        eventCode: 'EVT-READ-1',
        name: 'Read Query Concert',
        venue: 'City Hall',
        category: 'Concert',
        dateTime,
      },
      tickets: 2,
      unitPrice: { toString: () => '55.5' },
      totalPrice: { toString: () => '111' },
      bookedAt,
      status: 'confirmed',
      cancelledAt,
    }]);
    Booking.find.mockReturnValue(query);

    const result = await getMyBookings(new mongoose.Types.ObjectId());

    expect(query.populate).toHaveBeenCalledWith(
      'eventId',
      'eventCode name venue category dateTime',
    );
    expect(query.lean).toHaveBeenCalledTimes(1);
    expect(result).toEqual([{
      id: bookingId.toString(),
      event: {
        id: eventId.toString(),
        eventCode: 'EVT-READ-1',
        name: 'Read Query Concert',
        venue: 'City Hall',
        category: 'Concert',
        dateTime,
      },
      tickets: 2,
      unitPrice: 55.5,
      totalPrice: 111,
      bookedAt,
      status: 'confirmed',
      cancelledAt,
    }]);
  });
});
