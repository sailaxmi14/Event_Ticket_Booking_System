const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');

function unauthorized() {
  return new HttpError(401, 'UNAUTHORIZED', 'Authentication is required.');
}

async function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  const match = typeof authorization === 'string'
    ? /^Bearer\s+([^\s]+)$/i.exec(authorization)
    : null;

  if (!match) {
    return next(unauthorized());
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || !jwtSecret.trim()) {
    return next(
      new HttpError(500, 'AUTH_CONFIGURATION_ERROR', 'Authentication service is unavailable.'),
    );
  }

  let payload;
  try {
    payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return next(unauthorized());
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    typeof payload.sub !== 'string' ||
    !mongoose.isValidObjectId(payload.sub)
  ) {
    return next(unauthorized());
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return next(unauthorized());
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };

  return next();
}

module.exports = authenticate;
