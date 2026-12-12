const Booking = require('../models/Booking');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const { validateCustomerId } = require('../validators/adminValidation');

function bookingResponse(booking) {
  const customer = booking.userId;
  const event = booking.eventId;

  return {
    id: booking._id.toString(),
    customer: customer ? {
      id: customer._id.toString(),
      name: customer.name,
      email: customer.email,
    } : null,
    event: event ? {
      id: event._id.toString(),
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      dateTime: event.dateTime,
    } : null,
    tickets: booking.tickets,
    unitPrice: Number(booking.unitPrice.toString()),
    totalPrice: Number(booking.totalPrice.toString()),
    bookedAt: booking.bookedAt,
    status: booking.status,
  };
}

async function getAdminUsers() {
  const [users, bookingCounts] = await Promise.all([
    User.find({ role: 'customer' })
      .select('_id name email role createdAt')
      .sort({ createdAt: -1 })
      .lean(),
    Booking.aggregate([
      {
        $group: {
          _id: '$userId',
          totalBookings: { $sum: 1 },
          confirmedBookings: {
            $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
          },
          cancelledBookings: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);
  const countsByUserId = new Map(
    bookingCounts.map((count) => [count._id.toString(), count]),
  );

  return users.map((user) => {
    const counts = countsByUserId.get(user._id.toString());
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      totalBookings: counts?.totalBookings || 0,
      confirmedBookings: counts?.confirmedBookings || 0,
      cancelledBookings: counts?.cancelledBookings || 0,
    };
  });
}

async function getAdminBookings() {
  const bookings = await Booking.find({})
    .select('_id userId eventId tickets unitPrice totalPrice bookedAt status')
    .populate({ path: 'userId', select: '_id name email' })
    .populate({ path: 'eventId', select: '_id eventCode name venue dateTime' })
    .sort({ bookedAt: -1 })
    .lean();

  return bookings.map(bookingResponse);
}

async function getCustomerBookings(customerId) {
  validateCustomerId(customerId);

  const customer = await User.findOne({ _id: customerId, role: 'customer' })
    .select('_id')
    .lean();
  if (!customer) {
    throw new HttpError(404, 'CUSTOMER_NOT_FOUND', 'Customer was not found.');
  }

  const bookings = await Booking.find({ userId: customer._id })
    .select('_id userId eventId tickets unitPrice totalPrice bookedAt status')
    .populate({ path: 'userId', select: '_id name email' })
    .populate({ path: 'eventId', select: '_id eventCode name venue dateTime' })
    .sort({ bookedAt: -1 })
    .lean();

  return bookings.map(bookingResponse);
}

module.exports = { getAdminBookings, getAdminUsers, getCustomerBookings };
