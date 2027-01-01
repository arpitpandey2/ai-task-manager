// Express 4 does not catch rejected promises, so this passes them to the error handler.
export const asyncHandler = (handler) => (req, res, next) => handler(req, res, next).catch(next);
