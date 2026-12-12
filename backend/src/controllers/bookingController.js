const {
  addSeats,
  bookTickets,
  cancelBooking,
  getMyBookings,
} = require('../services/bookingService');

async function book(req, res) {
  const booking = await bookTickets(req.params.id, req.user.id, req.body);

  res.status(201).json({ booking });
}

async function addEventSeats(req, res) {
  const event = await addSeats(req.params.id, req.body);

  res.status(200).json({ event });
}

async function listMyBookings(req, res) {
  const bookings = await getMyBookings(req.user.id);

  res.status(200).json({ bookings });
}

async function cancel(req, res) {
  const booking = await cancelBooking(req.params.id, req.user.id);

  res.status(200).json({ booking });
}

module.exports = { addEventSeats, book, cancel, listMyBookings };
