const HttpError = require('../utils/HttpError');

function notFoundHandler(req, res, next) {
  next(new HttpError(404, 'NOT_FOUND', 'Route not found.'));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error && error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must contain valid JSON.',
      },
    });
  }

  if (error && error.name === 'ValidationError') {
    return res.status(400).json({
      error: {
        code: 'INVALID_INPUT',
        message: 'Request validation failed.',
      },
    });
  }

  if (error instanceof HttpError) {
    return res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
  }

  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}

module.exports = { errorHandler, notFoundHandler };
