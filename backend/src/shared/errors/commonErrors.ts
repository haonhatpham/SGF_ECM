import { ERROR_CODES } from '../constants/error-codes';
import { AppError } from './AppError';

export class ValidationError extends AppError {
  constructor(details?: object, message = 'Validation failed') {
    super(ERROR_CODES.VALIDATION, message, 400, details);
  }
}

export class MalformedJsonError extends AppError {
  constructor() {
    super(ERROR_CODES.VALIDATION, 'Malformed JSON request body', 400);
  }
}

export class RouteNotFoundError extends AppError {
  constructor() {
    super(ERROR_CODES.ROUTE_NOT_FOUND, 'Route not found', 404);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests') {
    super(ERROR_CODES.TOO_MANY_REQUESTS, message, 429);
  }
}

export class InternalError extends AppError {
  constructor(message = 'Internal server error') {
    super(ERROR_CODES.INTERNAL, message, 500, undefined, false);
  }
}
