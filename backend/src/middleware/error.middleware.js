'use strict';

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const status = Number(err.status) || 500;
  const exposeMessage = status < 500 || process.env.NODE_ENV !== 'production';

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    error: exposeMessage ? err.message : 'Internal server error',
  });
}

module.exports = { errorHandler, notFoundHandler };
