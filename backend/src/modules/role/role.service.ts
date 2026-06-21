import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import prisma from '../../config/database';
import { ERROR_CODES } from '../../shared/constants/error-codes';
import {
  ADMIN_CRITICAL_PERMISSIONS,
  PROTECTED_ROLE_NAMES,
} from '../../shared/constants/rbac-policy';
import { ROLES } from '../../shared/constants/roles';
import { AppError } from '../../shared/errors/AppError';
import { Page, Pageable, type Direction } from '../../shared/pagination';
import { generateId } from '../../shared/utils/id.util';
import type { RoleLookupResponse, RoleResponse } from './role.dto';
import type { CreateRoleInput, ListRolesQueryInput, UpdateRoleInput } from './role.request';

type TxClient = Prisma.TransactionClient | PrismaClient;

interface RoleRow {
  id: string;
  name: string;
  rolePermissions: Array<{ permission: { name: string } }>;
}

interface ListRolesInput extends ListRolesQueryInput {
  pageable?: Pageable;
}

const ROLE_WITH_PERMISSIONS = {
  rolePermissions: { include: { permission: true } },
} as const;

function toRoleResponse(row: RoleRow): RoleResponse {
  return {
    id: row.id,
    name: row.name,
    permissions: row.rolePermissions.map(
      (rolePermission) => rolePermission.permission.name,
    ),
  };
}

function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function uniquePermissions(permissions: readonly string[]): string[] {
  return [...new Set(permissions)];
}

function isProtectedRole(roleName: string): boolean {
  return PROTECTED_ROLE_NAMES.includes(
    roleName as (typeof PROTECTED_ROLE_NAMES)[number],
  );
}

function throwProtectedRole(message: string): never {
  throw new AppError(ERROR_CODES.ROLE_PROTECTED, message, 409);
}

function assertProtectedRoleUpdateAllowed(
  currentRole: RoleRow,
  input: UpdateRoleInput,
  nextPermissionNames?: readonly string[],
): void {
  if (!isProtectedRole(currentRole.name)) return;

  if (input.name !== undefined && input.name !== currentRole.name) {
    throwProtectedRole('Protected role cannot be renamed');
  }

  if (nextPermissionNames === undefined) return;

  const nextPermissions = new Set(nextPermissionNames);
  const missingCriticalPermission = ADMIN_CRITICAL_PERMISSIONS.find(
    (permission) => !nextPermissions.has(permission),
  );

  if (missingCriticalPermission) {
    throwProtectedRole(
      `Protected role must keep ${missingCriticalPermission}`,
    );
  }
}

function assertRoleDeleteAllowed(role: RoleRow): void {
  if (role.name === ROLES.ADMIN) {
    throwProtectedRole('Protected role cannot be deleted');
  }
}

function buildOrderBy(pageable: Pageable): Array<Record<string, Direction>> {
  if (pageable.sort.isUnsorted) {
    return [{ name: 'asc' }];
  }

  return pageable.sort.orders.map((order) => ({
    [String(order.property)]: order.direction,
  }));
}

function buildWhere(input: ListRolesInput): Prisma.RoleWhereInput {
  if (!input.search) return {};

  return {
    name: { contains: input.search, mode: 'insensitive' },
  };
}

async function loadPermissions(
  client: TxClient,
  permissionNames: readonly string[],
): Promise<Array<{ id: string; name: string }>> {
  const names = uniquePermissions(permissionNames);
  if (names.length === 0) return [];

  const permissions = await client.permission.findMany({
    where: { name: { in: names } },
    select: { id: true, name: true },
  });

  if (permissions.length !== names.length) {
    throw new AppError(
      ERROR_CODES.PERMISSION_NOT_FOUND,
      'Permission not found',
      404,
    );
  }

  return permissions;
}

async function findRoleOrThrow(client: TxClient, id: string): Promise<RoleRow> {
  const role = await client.role.findUnique({
    where: { id },
    include: ROLE_WITH_PERMISSIONS,
  });

  if (!role) {
    throw new AppError(ERROR_CODES.ROLE_NOT_FOUND, 'Role not found', 404);
  }

  return role;
}

export async function listRoles(
  input: ListRolesInput = {},
): Promise<Page<RoleResponse>> {
  const pageable = input.pageable ?? Pageable.from();
  const where = buildWhere(input);

  const [roles, total] = await Promise.all([
    prisma.role.findMany({
      where,
      include: ROLE_WITH_PERMISSIONS,
      orderBy: buildOrderBy(pageable),
      skip: pageable.offset,
      take: pageable.limit,
    }),
    prisma.role.count({ where }),
  ]);

  return Page.of(roles.map(toRoleResponse), total, pageable);
}

export async function createRole(input: CreateRoleInput): Promise<RoleResponse> {
  try {
    const role = await prisma.$transaction(async (tx) => {
      const permissions = await loadPermissions(tx, input.permissions);

      return tx.role.create({
        data: {
          id: generateId(),
          name: input.name,
          rolePermissions: {
            create: permissions.map((permission) => ({
              permissionId: permission.id,
            })),
          },
        },
        include: ROLE_WITH_PERMISSIONS,
      });
    });

    return toRoleResponse(role);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(
        ERROR_CODES.ROLE_NAME_CONFLICT,
        'Role name already in use',
        409,
      );
    }
    throw error;
  }
}

export async function getRole(id: string): Promise<RoleResponse> {
  return toRoleResponse(await findRoleOrThrow(prisma, id));
}

export async function updateRole(
  id: string,
  input: UpdateRoleInput,
): Promise<RoleResponse> {
  try {
    const role = await prisma.$transaction(async (tx) => {
      const currentRole = await findRoleOrThrow(tx, id);

      const data: Prisma.RoleUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.permissions !== undefined) {
        const permissions = await loadPermissions(tx, input.permissions);
        assertProtectedRoleUpdateAllowed(
          currentRole,
          input,
          permissions.map((permission) => permission.name),
        );
        data.rolePermissions = {
          deleteMany: {},
          create: permissions.map((permission) => ({
            permissionId: permission.id,
          })),
        };
      } else {
        assertProtectedRoleUpdateAllowed(currentRole, input);
      }

      return tx.role.update({
        where: { id },
        data,
        include: ROLE_WITH_PERMISSIONS,
      });
    });

    return toRoleResponse(role);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(
        ERROR_CODES.ROLE_NAME_CONFLICT,
        'Role name already in use',
        409,
      );
    }
    throw error;
  }
}

export async function deleteRole(id: string): Promise<void> {
  const role = await findRoleOrThrow(prisma, id);
  assertRoleDeleteAllowed(role);
  await prisma.role.delete({ where: { id } });
}

export async function getRoleLookup(): Promise<RoleLookupResponse[]> {
  const roles = await prisma.role.findMany({
    orderBy: { name: 'asc' },
    select: { name: true },
  });

  return roles.map((role) => ({
    id: role.name,
    label: role.name,
  }));
}
