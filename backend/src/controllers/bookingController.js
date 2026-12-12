const { bookTickets, addSeats } = require('../services/bookingService');

async function book(req, res) {
  const booking = await bookTickets(req.params.id, req.user.id, req.body);

  res.status(201).json({ booking });
}

async function addEventSeats(req, res) {
  const event = await addSeats(req.params.id, req.body);

  res.status(200).json({ event });
}

module.exports = { addEventSeats, book };
