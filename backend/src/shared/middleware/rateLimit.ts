import rateLimit from 'express-rate-limit';
import { env } from '../../config/env';
import { TooManyRequestsError } from '../errors/commonErrors';

function createLimiter(limit: number) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new TooManyRequestsError());
    },
  });
}

// Global cap applied to every request under the API prefix.
export const apiLimiter = createLimiter(env.RATE_LIMIT_GLOBAL);

// Stricter caps for credential-sensitive auth endpoints to slow brute-force.
export const loginLimiter = createLimiter(env.RATE_LIMIT_LOGIN);
export const refreshLimiter = createLimiter(env.RATE_LIMIT_REFRESH);
