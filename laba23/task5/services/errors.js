class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

class ValidationError extends HttpError {
  constructor(details) {
    super(422, 'validation failed', details);
    this.name = 'ValidationError';
  }
}

class NotFoundError extends HttpError {
  constructor(message) {
    super(404, message || 'not found');
    this.name = 'NotFoundError';
  }
}

module.exports = { HttpError, ValidationError, NotFoundError };
