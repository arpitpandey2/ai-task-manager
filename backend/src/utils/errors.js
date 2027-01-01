// An error with an HTTP status and a stable code. The error handler turns it into JSON.
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (details) =>
  new AppError(400, 'VALIDATION_ERROR', details.map((d) => d.message).join(' '), details);

export const notFound = (id) => new AppError(404, 'TASK_NOT_FOUND', `Task ${id} does not exist.`);
