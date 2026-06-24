import pino from 'pino';
import { env } from './env';

const isProduction = env.NODE_ENV === 'production';

// Structured JSON logging. In production we emit raw JSON for log aggregators
// (Datadog / CloudWatch / ELK); in development we pretty-print for readability.
export const logger = pino({
  level: env.LOG_LEVEL,
  ...(isProduction
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard' },
        },
      }),
});
