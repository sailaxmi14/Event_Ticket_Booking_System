const { loginUser, registerUser } = require('../services/authService');

async function login(req, res) {
  const result = await loginUser(req.body);

  res.status(200).json(result);
}

async function register(req, res) {
  const user = await registerUser(req.body);

  res.status(201).json({ user });
}

module.exports = { login, register };
