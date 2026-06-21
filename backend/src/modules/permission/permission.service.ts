import type { Prisma } from '../../generated/prisma/client';
import prisma from '../../config/database';
import { Page, Pageable, type Direction } from '../../shared/pagination';
import type { ListPermissionsQueryInput } from './permission.request';
import type {
  PermissionLookupResponse,
  PermissionResponse,
} from './permission.dto';

interface PermissionRow {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
}

interface ListPermissionsInput extends ListPermissionsQueryInput {
  pageable?: Pageable;
}

function toPermissionResponse(row: PermissionRow): PermissionResponse {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
  };
}

function buildOrderBy(pageable: Pageable): Array<Record<string, Direction>> {
  if (pageable.sort.isUnsorted) {
    return [{ name: 'asc' }];
  }

  return pageable.sort.orders.map((order) => ({
    [String(order.property)]: order.direction,
  }));
}

function buildWhere(
  input: ListPermissionsInput,
): Prisma.PermissionWhereInput {
  if (!input.search) return {};

  return {
    OR: [
      { name: { contains: input.search, mode: 'insensitive' } },
      { description: { contains: input.search, mode: 'insensitive' } },
    ],
  };
}

export async function listPermissions(
  input: ListPermissionsInput = {},
): Promise<Page<PermissionResponse>> {
  const pageable = input.pageable ?? Pageable.from();
  const where = buildWhere(input);

  const [permissions, total] = await Promise.all([
    prisma.permission.findMany({
      where,
      orderBy: buildOrderBy(pageable),
      skip: pageable.offset,
      take: pageable.limit,
    }),
    prisma.permission.count({ where }),
  ]);

  return Page.of(permissions.map(toPermissionResponse), total, pageable);
}

export async function getPermissionLookup(): Promise<
  PermissionLookupResponse[]
> {
  const permissions = await prisma.permission.findMany({
    orderBy: { name: 'asc' },
    select: { name: true },
  });

  return permissions.map((permission) => ({
    id: permission.name,
    label: permission.name,
  }));
}
