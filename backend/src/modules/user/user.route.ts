import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import { requirePermission } from '../../shared/middleware/requirePermission';
import { PERMISSIONS } from '../../shared/constants/permissions';
import {
  createUserController,
  deleteUserController,
  getUserController,
  listUsersController,
  updateUserController,
} from './user.controller';

export const USER_ROUTES = {
  ROOT: '/',
  DETAIL: '/:id',
} as const;

export const userRouter = Router();

userRouter.get(
  USER_ROUTES.ROOT,
  authenticate,
  requirePermission(PERMISSIONS.USER_READ),
  listUsersController,
);

userRouter.post(
  USER_ROUTES.ROOT,
  authenticate,
  requirePermission(PERMISSIONS.USER_WRITE),
  createUserController,
);

userRouter.get(
  USER_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.USER_READ),
  getUserController,
);

userRouter.patch(
  USER_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.USER_WRITE),
  updateUserController,
);

userRouter.delete(
  USER_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.USER_DELETE),
  deleteUserController,
);
