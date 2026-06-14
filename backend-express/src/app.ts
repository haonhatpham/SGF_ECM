import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { errorHandler } from './shared/errors/errorHandler';
import { apiLimiter } from './shared/middleware/rateLimit';
import { authRouter } from './features/auth/auth.router';
import { appConfig } from './config/app';
import { API_PREFIX, AUTH_BASE_PATH } from './shared/constants/api';

const app = express();

app.use(helmet());
app.use(cors({ origin: appConfig.corsOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use(API_PREFIX, apiLimiter);
app.use(AUTH_BASE_PATH, authRouter);

app.use(errorHandler);

export default app;
