import { ERROR_CODES } from '../constants/error-codes';
import { AppError } from './AppError';

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password', 401);
  }
}

export class TokenExpiredError extends AppError {
  constructor() {
    super(ERROR_CODES.TOKEN_EXPIRED, 'Access token expired', 401);
  }
}

export class TokenInvalidError extends AppError {
  constructor(message = 'Access token missing or invalid') {
    super(ERROR_CODES.TOKEN_INVALID, message, 401);
  }
}

export class InsufficientPermissionsError extends AppError {
  constructor() {
    super(
      ERROR_CODES.INSUFFICIENT_PERMISSIONS,
      'Insufficient permissions',
      403,
    );
  }
}

export class AccountDeactivatedError extends AppError {
  constructor() {
    super(ERROR_CODES.ACCOUNT_DEACTIVATED, 'Account is deactivated', 403);
  }
}

export class RefreshTokenInvalidError extends AppError {
  constructor(message = 'Refresh token invalid') {
    super(ERROR_CODES.REFRESH_TOKEN_INVALID, message, 401);
  }
}
