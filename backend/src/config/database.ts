import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { env } from './env';
import { logger } from './logger';

// Pool tuning for production load. Defaults of node-postgres are unbounded-ish
// for our needs; cap connections and fail fast on acquisition timeout.
const adapter = new PrismaPg({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

// Emit Prisma logs as events so they flow through the structured logger instead
// of Prisma's own stdout formatting.
const prisma = new PrismaClient({
  adapter,
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'warn' },
    { emit: 'event', level: 'error' },
  ],
});

prisma.$on('query', (event) => {
  logger.debug(
    { query: event.query, params: event.params, duration: event.duration },
    'prisma:query',
  );
});
prisma.$on('warn', (event) =>
  logger.warn({ target: event.target }, event.message),
);
prisma.$on('error', (event) =>
  logger.error({ target: event.target }, event.message),
);

export default prisma;
