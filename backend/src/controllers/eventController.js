const {
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} = require('../services/eventService');

async function create(req, res) {
  const event = await createEvent(req.body);

  res.status(201).json({ event });
}

async function list(req, res) {
  const events = await listUpcomingEvents();

  res.status(200).json(events);
}

async function search(req, res) {
  const events = await searchEvents(req.query);

  res.status(200).json(events);
}

async function update(req, res) {
  const event = await updateEvent(req.params.id, req.body);

  res.status(200).json({ event });
}

async function remove(req, res) {
  await deleteEvent(req.params.id);

  res.status(200).json({ message: 'Event deleted.' });
}

module.exports = { create, list, remove, search, update };
