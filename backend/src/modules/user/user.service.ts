import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import prisma from '../../config/database';
import { ERROR_CODES } from '../../shared/constants/error-codes';
import { ROLES } from '../../shared/constants/roles';
import { AppError } from '../../shared/errors/AppError';
import { Page, Pageable, type Direction } from '../../shared/pagination';
import { generateId } from '../../shared/utils/id.util';
import { hashPassword } from '../../shared/utils/hash.util';
import type {
  CreateUserInput,
  ListUsersQueryInput,
  UpdateUserInput,
} from './user.request';
import type { UserResponse } from './user.dto';

type TxClient = Prisma.TransactionClient | PrismaClient;

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  userRoles: Array<{ role: { name: string } }>;
}

interface ListUsersInput extends ListUsersQueryInput {
  pageable?: Pageable;
}

const USER_WITH_ROLES = {
  userRoles: { include: { role: true } },
} as const;

function toUserResponse(row: UserRow): UserResponse {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    roles: row.userRoles.map((userRole) => userRole.role.name),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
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

function uniqueRoles(roles: readonly string[]): string[] {
  return [...new Set(roles)];
}

function roleNamesFor(user: UserRow): string[] {
  return user.userRoles.map((userRole) => userRole.role.name);
}

function hasAdminRole(roleNames: readonly string[]): boolean {
  return roleNames.includes(ROLES.ADMIN);
}

function throwProtectedAdminUser(message: string): never {
  throw new AppError(ERROR_CODES.USER_PROTECTED, message, 409);
}

async function countActiveAdmins(client: TxClient): Promise<number> {
  return client.user.count({
    where: {
      isActive: true,
      userRoles: { some: { role: { name: ROLES.ADMIN } } },
    },
  });
}

async function assertAdminUserMutationAllowed(
  client: TxClient,
  currentUser: UserRow,
  nextRoleNames: readonly string[],
  nextIsActive: boolean,
  actorUserId?: string | null,
): Promise<void> {
  const currentRoleNames = roleNamesFor(currentUser);
  const isCurrentlyActiveAdmin =
    currentUser.isActive && hasAdminRole(currentRoleNames);

  if (!isCurrentlyActiveAdmin) return;

  const remainsActiveAdmin = nextIsActive && hasAdminRole(nextRoleNames);
  if (remainsActiveAdmin) return;

  if (actorUserId === currentUser.id) {
    throwProtectedAdminUser(
      'Admin cannot remove their own administrative access',
    );
  }

  const activeAdminCount = await countActiveAdmins(client);
  if (activeAdminCount <= 1) {
    throwProtectedAdminUser('System must keep at least one active admin');
  }
}

function buildOrderBy(pageable: Pageable): Array<Record<string, Direction>> {
  if (pageable.sort.isUnsorted) {
    return [{ createdAt: 'desc' }];
  }

  return pageable.sort.orders.map((order) => ({
    [String(order.property)]: order.direction,
  }));
}

function buildWhere(input: ListUsersInput): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};

  if (input.search) {
    where.OR = [
      { email: { contains: input.search, mode: 'insensitive' } },
      { fullName: { contains: input.search, mode: 'insensitive' } },
      { phone: { contains: input.search, mode: 'insensitive' } },
    ];
  }

  if (input.role) {
    where.userRoles = { some: { role: { name: input.role } } };
  }

  if (input.isActive !== undefined) {
    where.isActive = input.isActive;
  }

  return where;
}

async function loadRoles(
  client: TxClient,
  roleNames: readonly string[],
): Promise<Array<{ id: string; name: string }>> {
  const names = uniqueRoles(roleNames);
  const roles = await client.role.findMany({
    where: { name: { in: names } },
    select: { id: true, name: true },
  });

  if (roles.length !== names.length) {
    throw new AppError(ERROR_CODES.USER_NOT_FOUND, 'Role not found', 404);
  }

  return roles;
}

async function findUserOrThrow(client: TxClient, id: string): Promise<UserRow> {
  const user = await client.user.findUnique({
    where: { id },
    include: USER_WITH_ROLES,
  });

  if (!user) {
    throw new AppError(ERROR_CODES.USER_NOT_FOUND, 'User not found', 404);
  }

  return user;
}

export async function listUsers(
  input: ListUsersInput = {},
): Promise<Page<UserResponse>> {
  const pageable = input.pageable ?? Pageable.from();
  const where = buildWhere(input);

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: USER_WITH_ROLES,
      orderBy: buildOrderBy(pageable),
      skip: pageable.offset,
      take: pageable.limit,
    }),
    prisma.user.count({ where }),
  ]);

  return Page.of(users.map(toUserResponse), total, pageable);
}

export async function createUser(
  input: CreateUserInput,
): Promise<UserResponse> {
  try {
    const user = await prisma.$transaction(async (tx) => {
      const roles = await loadRoles(tx, input.roles);
      const passwordHash = await hashPassword(input.password);

      const created = await tx.user.create({
        data: {
          id: generateId(),
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone ?? null,
          userRoles: {
            create: roles.map((role) => ({
              roleId: role.id,
            })),
          },
        },
        include: USER_WITH_ROLES,
      });

      return created;
    });

    return toUserResponse(user);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(
        ERROR_CODES.USER_EMAIL_CONFLICT,
        'Email already in use',
        409,
      );
    }
    throw error;
  }
}

export async function getUser(id: string): Promise<UserResponse> {
  return toUserResponse(await findUserOrThrow(prisma, id));
}

export async function updateUser(
  id: string,
  input: UpdateUserInput,
  actorUserId?: string | null,
): Promise<UserResponse> {
  try {
    const user = await prisma.$transaction(async (tx) => {
      const currentUser = await findUserOrThrow(tx, id);
      const nextRoleNames =
        input.roles !== undefined
          ? uniqueRoles(input.roles)
          : roleNamesFor(currentUser);
      const nextIsActive = input.isActive ?? currentUser.isActive;

      await assertAdminUserMutationAllowed(
        tx,
        currentUser,
        nextRoleNames,
        nextIsActive,
        actorUserId,
      );

      const data: Prisma.UserUpdateInput = {};
      if (input.email !== undefined) data.email = input.email;
      if (input.fullName !== undefined) data.fullName = input.fullName;
      if (input.phone !== undefined) data.phone = input.phone;
      if (input.isActive !== undefined) data.isActive = input.isActive;
      if (input.password !== undefined) {
        data.passwordHash = await hashPassword(input.password);
      }

      if (input.roles !== undefined) {
        const roles = await loadRoles(tx, input.roles);
        data.userRoles = {
          deleteMany: {},
          create: roles.map((role) => ({
            roleId: role.id,
          })),
        };
      }

      return tx.user.update({
        where: { id },
        data,
        include: USER_WITH_ROLES,
      });
    });

    return toUserResponse(user);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(
        ERROR_CODES.USER_EMAIL_CONFLICT,
        'Email already in use',
        409,
      );
    }
    throw error;
  }
}

export async function deactivateUser(
  id: string,
  actorUserId?: string | null,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const currentUser = await findUserOrThrow(tx, id);
    await assertAdminUserMutationAllowed(
      tx,
      currentUser,
      roleNamesFor(currentUser),
      false,
      actorUserId,
    );

    await tx.user.update({
      where: { id },
      data: { isActive: false },
    });
  });
}
