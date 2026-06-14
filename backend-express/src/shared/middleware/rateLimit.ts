import rateLimit from 'express-rate-limit';
import { env } from '../../config/env';
import { ERROR_CODES } from '../constants/error-codes';
import { AppError } from '../errors/AppError';

export const apiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(ERROR_CODES.TOO_MANY_REQUESTS, 'Too many requests', 429));
  },
});
