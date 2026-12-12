const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireAdmin = require('../middleware/requireAdmin');
const {
  create,
  list,
  remove,
  search,
  update,
} = require('../controllers/eventController');

const router = express.Router();

router.get('/search', authenticate, search);
router.post('/', authenticate, requireAdmin, create);
router.get('/', authenticate, list);
router.put('/:id', authenticate, requireAdmin, update);
router.delete('/:id', authenticate, requireAdmin, remove);

module.exports = router;
