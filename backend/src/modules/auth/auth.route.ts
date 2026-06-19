import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import {
  loginController,
  refreshController,
  meController,
  logoutController,
} from './auth.controller';
import { AUTH_ROUTES } from './auth.constants';

export const authRouter = Router();

authRouter.post(AUTH_ROUTES.LOGIN, loginController);
authRouter.post(AUTH_ROUTES.REFRESH, refreshController);
authRouter.get(AUTH_ROUTES.ME, authenticate, meController);
authRouter.post(AUTH_ROUTES.LOGOUT, authenticate, logoutController);
