const {
  getAdminBookings,
  getAdminUsers,
  getCustomerBookings,
} = require('../services/adminService');

async function listUsers(req, res) {
  const users = await getAdminUsers();
  res.status(200).json({ users });
}

async function listBookings(req, res) {
  const bookings = await getAdminBookings();
  res.status(200).json({ bookings });
}

async function listCustomerBookings(req, res) {
  const bookings = await getCustomerBookings(req.params.id);
  res.status(200).json({ bookings });
}

module.exports = { listBookings, listCustomerBookings, listUsers };
