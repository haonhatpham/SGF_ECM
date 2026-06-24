import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { logger } from './config/logger';
import {
  errorHandler,
  malformedJsonHandler,
} from './shared/errors/errorHandler';
import { apiLimiter } from './shared/middleware/rateLimit';
import { notFound } from './shared/middleware/notFound';
import { authRouter } from './modules/auth';
import { healthRouter } from './modules/health';
import { permissionRouter } from './modules/permission';
import { queueRouter } from './modules/queue';
import { roleRouter } from './modules/role';
import { userRouter } from './modules/user';
import { realtimeRouter } from './shared/realtime';
import { appConfig } from './config/app';
import {
  API_PREFIX,
  AUTH_BASE_PATH,
  EVENTS_BASE_PATH,
  PERMISSIONS_BASE_PATH,
  QUEUE_BASE_PATH,
  ROLES_BASE_PATH,
  USERS_BASE_PATH,
} from './shared/constants/api';

const app = express();

app.use(pinoHttp({ logger }));
app.use(helmet());
app.use(cors({ origin: appConfig.corsOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(malformedJsonHandler);
app.use(cookieParser());

app.use(healthRouter);

app.use(API_PREFIX, apiLimiter);
app.use(AUTH_BASE_PATH, authRouter);
app.use(EVENTS_BASE_PATH, realtimeRouter);
app.use(PERMISSIONS_BASE_PATH, permissionRouter);
app.use(ROLES_BASE_PATH, roleRouter);
app.use(USERS_BASE_PATH, userRouter);
app.use(QUEUE_BASE_PATH, queueRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
