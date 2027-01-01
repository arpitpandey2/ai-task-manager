import { AppError } from '../utils/errors.js';

export const notFoundHandler = (req, res, next) =>
  next(new AppError(404, 'ROUTE_NOT_FOUND', `No route for ${req.method} ${req.path}.`));

// The one place where errors become HTTP responses.
export const errorHandler = (logger) => (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') err = new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  if (err.type === 'entity.too.large') err = new AppError(413, 'BODY_TOO_LARGE', 'The request body is too large.');

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  // Unexpected: log the detail, but do not send internals to the client.
  logger({ level: 'error', event: 'unhandled_error', path: req.path, message: err.message, stack: err.stack });
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' } });
};
