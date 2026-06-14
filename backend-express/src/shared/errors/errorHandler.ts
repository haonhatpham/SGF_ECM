import { Request, Response, NextFunction } from 'express';
import { AppError } from './AppError';
import { ERROR_CODES } from '../constants/error-codes';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? {},
      },
    });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    success: false,
    error: {
      code: ERROR_CODES.INTERNAL,
      message: 'Internal server error',
      details: {},
    },
  });
}
