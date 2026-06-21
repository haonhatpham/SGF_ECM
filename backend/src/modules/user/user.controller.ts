import { Request, Response } from 'express';
import { ValidationError } from '../../shared/errors/commonErrors';
import { extractPageable } from '../../shared/pagination';
import { serialize } from '../../shared/utils/response.util';
import {
  CreateUserSchema,
  ListUsersQuerySchema,
  UpdateUserSchema,
  UserIdParamSchema,
} from './user.request';
import * as userService from './user.service';

const USER_SORT_FIELDS = [
  'email',
  'fullName',
  'createdAt',
  'isActive',
] as const;

export async function listUsersController(
  req: Request,
  res: Response,
): Promise<void> {
  const query = ListUsersQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new ValidationError(query.error.flatten());
  }

  const pageable = extractPageable(req, USER_SORT_FIELDS);
  const users = await userService.listUsers({
    ...query.data,
    pageable,
  });

  res.status(200).json(serialize(users));
}

export async function createUserController(
  req: Request,
  res: Response,
): Promise<void> {
  const body = CreateUserSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const user = await userService.createUser(body.data);
  res.status(201).json(serialize(user));
}

export async function getUserController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = UserIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const user = await userService.getUser(params.data.id);
  res.status(200).json(serialize(user));
}

export async function updateUserController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = UserIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const body = UpdateUserSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const user = await userService.updateUser(
    params.data.id,
    body.data,
    req.user?.sub ?? null,
  );
  res.status(200).json(serialize(user));
}

export async function deleteUserController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = UserIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  await userService.deactivateUser(params.data.id, req.user?.sub ?? null);
  res.status(204).send();
}
