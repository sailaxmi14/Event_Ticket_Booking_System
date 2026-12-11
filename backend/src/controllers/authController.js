const { registerUser } = require('../services/authService');

async function register(req, res) {
  const user = await registerUser(req.body);

  res.status(201).json({ user });
}

module.exports = { register };
