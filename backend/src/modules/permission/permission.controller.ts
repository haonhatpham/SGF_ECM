import { Request, Response } from 'express';
import { ValidationError } from '../../shared/errors/commonErrors';
import { extractPageable } from '../../shared/pagination';
import { serialize } from '../../shared/utils/response.util';
import { ListPermissionsQuerySchema } from './permission.request';
import * as permissionService from './permission.service';

const PERMISSION_SORT_FIELDS = ['name', 'createdAt'] as const;

export async function listPermissionsController(
  req: Request,
  res: Response,
): Promise<void> {
  const query = ListPermissionsQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new ValidationError(query.error.flatten());
  }

  const pageable = extractPageable(req, PERMISSION_SORT_FIELDS);
  const permissions = await permissionService.listPermissions({
    ...query.data,
    pageable,
  });

  res.status(200).json(serialize(permissions));
}

export async function permissionLookupController(
  _req: Request,
  res: Response,
): Promise<void> {
  const permissions = await permissionService.getPermissionLookup();
  res.status(200).json(serialize(permissions));
}
