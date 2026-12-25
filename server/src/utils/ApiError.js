// An expected error with an HTTP status. Throw it anywhere; error.middleware turns it into
// JSON in the user's language. `params` fills {{name}} in the message.
export class ApiError extends Error {
  constructor(statusCode, message, { code, errors, params, details } = {}) {
    super(message);
    Object.assign(this, { statusCode, code, errors, params, details });
  }
}
