const mongoose = require('mongoose');
const Booking = require('../src/models/Booking');
const User = require('../src/models/User');
const Event = require('../src/models/Event');
const {
  closeTestDatabase,
  connectTestDatabase,
} = require('./helpers/testDatabase');

const prefix = `booking-model-${process.pid}-${Date.now()}`;
let testDatabaseReady = false;

function validBookingData() {
  return {
    userId: new mongoose.Types.ObjectId(),
    eventId: new mongoose.Types.ObjectId(),
    tickets: 2,
    unitPrice: 19.99,
    totalPrice: 39.98,
  };
}

async function expectValidationError(booking, field) {
  await expect(booking.validate()).rejects.toHaveProperty(`errors.${field}`);
}

beforeAll(async () => {
  await connectTestDatabase();
  await Promise.all([Booking.init(), User.init(), Event.init()]);
  testDatabaseReady = true;
});

afterAll(async () => {
  if (testDatabaseReady) {
    await Booking.deleteMany({ $or: [] });
  }
  await closeTestDatabase();
});

describe('Booking model', () => {
  it('accepts valid booking data', async () => {
    const booking = new Booking(validBookingData());

    await expect(booking.validate()).resolves.toBeUndefined();
  });

  it('requires userId', async () => {
    const data = validBookingData();
    delete data.userId;

    await expectValidationError(new Booking(data), 'userId');
  });

  it('requires eventId', async () => {
    const data = validBookingData();
    delete data.eventId;

    await expectValidationError(new Booking(data), 'eventId');
  });

  it.each([0, -1, 1.5, '2'])('rejects invalid tickets value %p', async (tickets) => {
    await expectValidationError(new Booking({ ...validBookingData(), tickets }), 'tickets');
  });

  it('rejects negative, zero, and excessive-precision prices', async () => {
    await expectValidationError(
      new Booking({ ...validBookingData(), unitPrice: -1 }),
      'unitPrice',
    );
    await expectValidationError(
      new Booking({ ...validBookingData(), totalPrice: 0 }),
      'totalPrice',
    );
    await expectValidationError(
      new Booking({ ...validBookingData(), unitPrice: 10.001 }),
      'unitPrice',
    );
  });

  it('defaults status to confirmed and cancelledAt to null', () => {
    const booking = new Booking(validBookingData());

    expect(booking.status).toBe('confirmed');
    expect(booking.cancelledAt).toBeNull();
  });

  it('rejects unsupported booking statuses', async () => {
    await expectValidationError(
      new Booking({ ...validBookingData(), status: 'pending' }),
      'status',
    );
  });

  it('creates indexes for userId, eventId, and bookedAt', async () => {
    const indexes = await Booking.collection.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { userId: 1, bookedAt: -1 } }),
        expect.objectContaining({ key: { eventId: 1 } }),
      ]),
    );
  });

  it('stores exact two-decimal Decimal128 prices', async () => {
    const booking = new Booking(validBookingData());
    await booking.validate();

    expect(booking.unitPrice.toString()).toBe('19.99');
    expect(booking.totalPrice.toString()).toBe('39.98');
  });
});
