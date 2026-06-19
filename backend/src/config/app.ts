import { env } from './env';

export const appConfig = {
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  corsOrigin: env.CORS_ORIGIN,
};
