const { createEvent } = require('../services/eventService');

async function create(req, res) {
  const event = await createEvent(req.body);

  res.status(201).json({ event });
}

module.exports = { create };
