const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireAdmin = require('../middleware/requireAdmin');
const { create, list } = require('../controllers/eventController');

const router = express.Router();

router.post('/', authenticate, requireAdmin, create);
router.get('/', authenticate, list);

module.exports = router;
