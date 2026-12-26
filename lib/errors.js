// Errors that the application throws on purpose.
// "fields" holds messages for form fields: { capacity: 'Capacity is required' }
class AppError extends Error {
  constructor(name, status, message, fields) {
    super(message);
    this.name = name;
    this.status = status;
    this.fields = fields;
  }
}

class ValidationError extends AppError {
  constructor(fields, message = 'Please check the entered values') {
    super('ValidationError', 400, message, fields);
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super('NotFound', 404, message);
  }
}

class ConflictError extends AppError {
  constructor(fields, message) {
    super('Conflict', 409, message, fields);
  }
}

// The external API failed: 502 (bad answer) or 504 (no answer in time).
class UpstreamError extends AppError {
  constructor(status, message) {
    super(status === 504 ? 'GatewayTimeout' : 'BadGateway', status, message);
  }
}

module.exports = { ValidationError, NotFoundError, ConflictError, UpstreamError };
