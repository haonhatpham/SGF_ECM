import { Router } from 'express';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { authenticate } from '../../shared/middleware/authenticate';
import { requirePermission } from '../../shared/middleware/requirePermission';
import {
  createRoleController,
  deleteRoleController,
  getRoleController,
  listRolesController,
  roleLookupController,
  updateRoleController,
} from './role.controller';

export const ROLE_ROUTES = {
  ROOT: '/',
  LOOKUP: '/lookup',
  DETAIL: '/:id',
} as const;

export const roleRouter = Router();

roleRouter.get(
  ROLE_ROUTES.ROOT,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_READ),
  listRolesController,
);

roleRouter.post(
  ROLE_ROUTES.ROOT,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_WRITE),
  createRoleController,
);

roleRouter.get(
  ROLE_ROUTES.LOOKUP,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_READ),
  roleLookupController,
);

roleRouter.get(
  ROLE_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_READ),
  getRoleController,
);

roleRouter.patch(
  ROLE_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_WRITE),
  updateRoleController,
);

roleRouter.delete(
  ROLE_ROUTES.DETAIL,
  authenticate,
  requirePermission(PERMISSIONS.ROLE_DELETE),
  deleteRoleController,
);
