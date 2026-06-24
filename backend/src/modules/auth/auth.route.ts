import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import {
  loginLimiter,
  refreshLimiter,
} from '../../shared/middleware/rateLimit';
import {
  loginController,
  refreshController,
  meController,
  logoutController,
} from './auth.controller';
import { AUTH_ROUTES } from './auth.constants';

export const authRouter = Router();

authRouter.post(AUTH_ROUTES.LOGIN, loginLimiter, loginController);
authRouter.post(AUTH_ROUTES.REFRESH, refreshLimiter, refreshController);
authRouter.get(AUTH_ROUTES.ME, authenticate, meController);
authRouter.post(AUTH_ROUTES.LOGOUT, authenticate, logoutController);
