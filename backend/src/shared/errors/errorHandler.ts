import { Request, Response, NextFunction } from 'express';
import { appConfig } from '../../config/app';
import { logger } from '../../config/logger';
import { AppError } from './AppError';
import { ERROR_CODES } from '../constants/error-codes';
import { MalformedJsonError } from './commonErrors';

const INTERNAL_ERROR_MESSAGE = 'Internal server error';

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError && typeof error === 'object' && 'body' in error
  );
}

export function malformedJsonHandler(
  err: unknown,
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (isMalformedJsonError(err)) {
    next(new MalformedJsonError());
    return;
  }

  next(err);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    logger.warn(
      {
        code: err.code,
        status: err.statusCode,
        method: req.method,
        path: req.originalUrl,
        message: err.message,
      },
      'AppError',
    );

    const shouldExpose = !appConfig.isProduction || err.expose;
    const body: {
      error: {
        status: number;
        code: string;
        message: string;
        details?: object;
      };
    } = {
      error: {
        status: err.statusCode,
        code: err.code,
        message: shouldExpose ? err.message : INTERNAL_ERROR_MESSAGE,
      },
    };
    if (shouldExpose && err.details !== undefined) {
      body.error.details = err.details;
    }

    res.status(err.statusCode).json({
      ...body,
    });
    return;
  }

  logger.error(
    {
      err,
      method: req.method,
      path: req.originalUrl,
    },
    'Unhandled Error',
  );

  const message =
    !appConfig.isProduction && err instanceof Error
      ? err.message
      : INTERNAL_ERROR_MESSAGE;

  res.status(500).json({
    error: {
      status: 500,
      code: ERROR_CODES.INTERNAL,
      message,
    },
  });
}
