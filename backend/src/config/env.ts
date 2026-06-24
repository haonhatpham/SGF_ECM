import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // Rate limiting — window shared by all limiters, per-endpoint request caps.
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60 * 1000),
  RATE_LIMIT_GLOBAL: z.coerce.number().default(300),
  RATE_LIMIT_LOGIN: z.coerce.number().default(5),
  RATE_LIMIT_REFRESH: z.coerce.number().default(20),
  RATE_LIMIT_PUBLIC: z.coerce.number().default(60),
  RATE_LIMIT_OPERATOR: z.coerce.number().default(1000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  TZ: z.string().default('Asia/Ho_Chi_Minh'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
