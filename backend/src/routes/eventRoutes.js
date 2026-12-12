const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireAdmin = require('../middleware/requireAdmin');
const { create } = require('../controllers/eventController');

const router = express.Router();

router.post('/', authenticate, requireAdmin, create);

module.exports = router;
