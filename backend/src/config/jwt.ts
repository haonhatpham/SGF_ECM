import { env } from './env';
import { parseDurationMs } from '../shared/utils/duration.util';

export const jwtConfig = {
  secret: env.JWT_SECRET,
  expiresIn: env.JWT_EXPIRES_IN,
  refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  // Refresh lifetime in ms, derived from JWT_REFRESH_EXPIRES_IN so the cookie
  // maxAge and the DB expiresAt stay single-sourced from config.
  refreshExpiresMs: parseDurationMs(env.JWT_REFRESH_EXPIRES_IN),
};
