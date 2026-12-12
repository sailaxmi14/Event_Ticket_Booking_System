const express = require('express');
const authenticate = require('../middleware/authenticate');
const {
  cancel,
  listMyBookings,
} = require('../controllers/bookingController');

const router = express.Router();

router.get('/me', authenticate, listMyBookings);
router.post('/:id/cancel', authenticate, cancel);

module.exports = router;
