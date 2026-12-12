const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireAdmin = require('../middleware/requireAdmin');
const {
  listBookings,
  listCustomerBookings,
  listUsers,
} = require('../controllers/adminController');

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/users/:id/bookings', listCustomerBookings);
router.get('/users', listUsers);
router.get('/bookings', listBookings);

module.exports = router;
