const HttpError = require('../utils/HttpError');

function requireAdmin(req, res, next) {
  if (!req.user) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication is required.'));
  }

  if (req.user.role !== 'admin') {
    return next(new HttpError(403, 'FORBIDDEN', 'Administrator access is required.'));
  }

  return next();
}

module.exports = requireAdmin;
