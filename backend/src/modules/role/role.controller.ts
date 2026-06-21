import { Request, Response } from 'express';
import { ValidationError } from '../../shared/errors/commonErrors';
import { extractPageable } from '../../shared/pagination';
import { serialize } from '../../shared/utils/response.util';
import {
  CreateRoleSchema,
  ListRolesQuerySchema,
  RoleIdParamSchema,
  UpdateRoleSchema,
} from './role.request';
import * as roleService from './role.service';

const ROLE_SORT_FIELDS = ['name'] as const;

export async function listRolesController(
  req: Request,
  res: Response,
): Promise<void> {
  const query = ListRolesQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new ValidationError(query.error.flatten());
  }

  const pageable = extractPageable(req, ROLE_SORT_FIELDS);
  const roles = await roleService.listRoles({
    ...query.data,
    pageable,
  });

  res.status(200).json(serialize(roles));
}

export async function createRoleController(
  req: Request,
  res: Response,
): Promise<void> {
  const body = CreateRoleSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const role = await roleService.createRole(body.data);
  res.status(201).json(serialize(role));
}

export async function getRoleController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = RoleIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const role = await roleService.getRole(params.data.id);
  res.status(200).json(serialize(role));
}

export async function updateRoleController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = RoleIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const body = UpdateRoleSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const role = await roleService.updateRole(params.data.id, body.data);
  res.status(200).json(serialize(role));
}

export async function deleteRoleController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = RoleIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  await roleService.deleteRole(params.data.id);
  res.status(204).send();
}

export async function roleLookupController(
  _req: Request,
  res: Response,
): Promise<void> {
  const roles = await roleService.getRoleLookup();
  res.status(200).json(serialize(roles));
}
