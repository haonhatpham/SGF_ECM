import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { authenticate } from '../../shared/middleware/authenticate';
import { requirePermission } from '../../shared/middleware/requirePermission';
import {
  listPermissionsController,
  permissionLookupController,
} from './permission.controller';

export const PERMISSION_ROUTES = {
  ROOT: '/',
  LOOKUP: '/lookup',
} as const;

export const permissionRouter = Router();

permissionRouter.get(
  PERMISSION_ROUTES.ROOT,
  authenticate,
  requirePermission(PERMISSIONS.PERMISSION_READ),
  listPermissionsController,
);

permissionRouter.get(
  PERMISSION_ROUTES.LOOKUP,
  authenticate,
  requirePermission(PERMISSIONS.PERMISSION_READ),
  permissionLookupController,
);
