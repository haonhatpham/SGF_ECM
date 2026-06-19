import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {
  errorHandler,
  malformedJsonHandler,
} from './shared/errors/errorHandler';
import { apiLimiter } from './shared/middleware/rateLimit';
import { notFound } from './shared/middleware/notFound';
import { authRouter } from './modules/auth';
import { queueRouter } from './modules/queue';
import { appConfig } from './config/app';
import {
  API_PREFIX,
  AUTH_BASE_PATH,
  QUEUE_BASE_PATH,
} from './shared/constants/api';

const app = express();

app.use(helmet());
app.use(cors({ origin: appConfig.corsOrigin, credentials: true }));
app.use(express.json());
app.use(malformedJsonHandler);
app.use(cookieParser());

app.use(API_PREFIX, apiLimiter);
app.use(AUTH_BASE_PATH, authRouter);
app.use(QUEUE_BASE_PATH, queueRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
