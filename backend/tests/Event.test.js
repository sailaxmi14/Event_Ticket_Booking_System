const mongoose = require('mongoose');
const Event = require('../src/models/Event');
const {
  closeTestDatabase,
  connectTestDatabase,
} = require('./helpers/testDatabase');

const eventCodePrefix = `EVENT-RED-${process.pid}-${Date.now()}`;
const futureDate = new Date('2030-06-15T18:30:00.000Z');
let testDatabaseReady = false;

function validEventData(suffix) {
  return {
    eventCode: `${eventCodePrefix}-${suffix}`,
    name: 'Test Concert',
    venue: 'Test Venue',
    category: 'Concert',
    dateTime: futureDate,
    ticketPrice: 125.5,
    availableSeats: 40,
  };
}

async function deleteTestEvents() {
  if (!testDatabaseReady) return;
  if (mongoose.connection.name !== 'event_ticket_test') {
    throw new Error('Refusing Event test cleanup outside event_ticket_test.');
  }
  await Event.deleteMany({ eventCode: new RegExp(`^${eventCodePrefix}`) });
}

async function expectValidationError(event, field) {
  await expect(event.validate()).rejects.toHaveProperty(`errors.${field}`);
}

beforeAll(async () => {
  await connectTestDatabase();
  await Event.init();
  testDatabaseReady = true;
});

afterEach(deleteTestEvents);

afterAll(async () => {
  await deleteTestEvents();
  await closeTestDatabase();
});

describe('Event model', () => {
  it('accepts valid event data and creates an identifier and timestamps', async () => {
    const event = await new Event(validEventData('valid')).save();

    expect(event._id).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(event.createdAt).toBeInstanceOf(Date);
    expect(event.updatedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['eventCode', (data) => delete data.eventCode],
    ['name', (data) => delete data.name],
    ['venue', (data) => delete data.venue],
    ['category', (data) => delete data.category],
    ['dateTime', (data) => delete data.dateTime],
    ['ticketPrice', (data) => delete data.ticketPrice],
    ['availableSeats', (data) => delete data.availableSeats],
  ])('requires %s', async (field, removeField) => {
    const data = validEventData(`missing-${field}`);
    removeField(data);

    await expectValidationError(new Event(data), field);
  });

  it('trims and uppercases the event code', async () => {
    const event = new Event({
      ...validEventData('normalized'),
      eventCode: `  ${eventCodePrefix.toLowerCase()}-normalized  `,
    });

    await event.validate();

    expect(event.eventCode).toBe(`${eventCodePrefix}-NORMALIZED`);
  });

  it('trims event name and venue', async () => {
    const event = new Event({
      ...validEventData('trimmed'),
      name: '  Test Concert  ',
      venue: '  Test Venue  ',
    });

    await event.validate();

    expect(event.name).toBe('Test Concert');
    expect(event.venue).toBe('Test Venue');
  });

  it('rejects duplicate event codes after normalization', async () => {
    const eventCode = `${eventCodePrefix}-duplicate`;
    await new Event({ ...validEventData('first'), eventCode }).save();
    const duplicate = new Event({
      ...validEventData('second'),
      eventCode: `  ${eventCode.toLowerCase()}  `,
    });

    await expect(duplicate.save()).rejects.toMatchObject({ code: 11000 });
  });

  it('initializes a unique database index on eventCode', async () => {
    const indexes = await Event.collection.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { eventCode: 1 }, unique: true }),
      ]),
    );
  });

  it('initializes a database index on dateTime', async () => {
    const indexes = await Event.collection.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { dateTime: 1 } }),
      ]),
    );
  });

  it.each(['Party', '', 'concert'])('rejects unsupported category %s', async (category) => {
    const event = new Event({
      ...validEventData(`invalid-category-${category}`),
      category,
    });

    await expectValidationError(event, 'category');
  });

  it.each(['Concert', 'Conference', 'Sports', 'Theatre', 'Other'])(
    'accepts the %s category',
    async (category) => {
      const event = new Event({
        ...validEventData(`category-${category}`),
        category,
      });

      await expect(event.validate()).resolves.toBeUndefined();
    },
  );

  it('rejects an invalid date', async () => {
    const event = new Event({
      ...validEventData('invalid-date'),
      dateTime: 'not-a-date',
    });

    await expectValidationError(event, 'dateTime');
  });

  it('accepts a historical event as a valid database record', async () => {
    const event = new Event({
      ...validEventData('historical'),
      dateTime: new Date('2000-01-01T00:00:00.000Z'),
    });

    await expect(event.validate()).resolves.toBeUndefined();
  });

  it('rejects a negative ticket price', async () => {
    const event = new Event({
      ...validEventData('negative-price'),
      ticketPrice: -0.01,
    });

    await expectValidationError(event, 'ticketPrice');
  });

  it('rejects a non-finite ticket price', async () => {
    const event = new Event({
      ...validEventData('non-finite-price'),
      ticketPrice: Number.POSITIVE_INFINITY,
    });

    await expectValidationError(event, 'ticketPrice');
  });

  it('rejects a ticket price with more than two decimal places', async () => {
    const event = new Event({
      ...validEventData('fractional-price'),
      ticketPrice: 12.345,
    });

    await expectValidationError(event, 'ticketPrice');
  });

  it('accepts a ticket price with two decimal places', async () => {
    const event = new Event({
      ...validEventData('two-decimal-price'),
      ticketPrice: 12.34,
    });

    await expect(event.validate()).resolves.toBeUndefined();
  });

  it('rejects fractional available seats', async () => {
    const event = new Event({
      ...validEventData('fractional-seats'),
      availableSeats: 2.5,
    });

    await expectValidationError(event, 'availableSeats');
  });

  it('rejects negative available seats', async () => {
    const event = new Event({
      ...validEventData('negative-seats'),
      availableSeats: -1,
    });

    await expectValidationError(event, 'availableSeats');
  });
});
