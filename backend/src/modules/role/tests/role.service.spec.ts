import * as roleService from '../role.service';
import prisma from '../../../config/database';
import * as idUtil from '../../../shared/utils/id.util';
import { Pageable } from '../../../shared/pagination';

jest.mock('../../../config/database', () => {
  const role = {
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const permission = {
    findMany: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      role,
      permission,
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ role, permission }),
      ),
    },
  };
});

jest.mock('../../../shared/utils/id.util');

const mockPrisma = prisma as any;

function roleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ROLE01',
    name: 'admin',
    rolePermissions: [
      { permission: { name: 'user:read' } },
      { permission: { name: 'role:read' } },
    ],
    ...overrides,
  };
}

const adminCriticalPermissionNames = [
  'user:read',
  'user:write',
  'user:delete',
  'role:read',
  'role:write',
  'role:delete',
  'permission:read',
];

function permissionRows(names: string[]) {
  return names.map((name, index) => ({ id: `PERM${index + 1}`, name }));
}

describe('RoleService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (idUtil.generateId as jest.Mock).mockReturnValue('ROLE01');
  });

  describe('listRoles', () => {
    it('returns paginated roles with permissions', async () => {
      mockPrisma.role.findMany.mockResolvedValue([roleRow()]);
      mockPrisma.role.count.mockResolvedValue(1);

      const result = await roleService.listRoles({
        search: 'adm',
        pageable: Pageable.from(2, 8, '-name'),
      });

      const expectedWhere = {
        name: { contains: 'adm', mode: 'insensitive' },
      };
      expect(mockPrisma.role.findMany).toHaveBeenCalledWith({
        where: expectedWhere,
        include: { rolePermissions: { include: { permission: true } } },
        orderBy: [{ name: 'desc' }],
        skip: 8,
        take: 8,
      });
      expect(mockPrisma.role.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
      expect(result.items[0]).toEqual({
        id: 'ROLE01',
        name: 'admin',
        permissions: ['user:read', 'role:read'],
      });
    });
  });

  describe('createRole', () => {
    it('creates a role and assigns permissions', async () => {
      mockPrisma.permission.findMany.mockResolvedValue([
        { id: 'PERM01', name: 'user:read' },
      ]);
      mockPrisma.role.create.mockResolvedValue(
        roleRow({ rolePermissions: [{ permission: { name: 'user:read' } }] }),
      );

      const result = await roleService.createRole({
        name: 'manager',
        permissions: ['user:read'],
      });

      expect(mockPrisma.role.create).toHaveBeenCalledWith({
        data: {
          id: 'ROLE01',
          name: 'manager',
          rolePermissions: {
            create: [{ permissionId: 'PERM01' }],
          },
        },
        include: { rolePermissions: { include: { permission: true } } },
      });
      expect(result.permissions).toEqual(['user:read']);
    });

    it('throws PERM_001 when a requested permission does not exist', async () => {
      mockPrisma.permission.findMany.mockResolvedValue([]);

      await expect(
        roleService.createRole({
          name: 'manager',
          permissions: ['user:read'],
        }),
      ).rejects.toMatchObject({
        code: 'PERM_001',
        statusCode: 404,
      });
    });

    it('throws ROLE_002 on duplicate role name', async () => {
      mockPrisma.permission.findMany.mockResolvedValue([]);
      mockPrisma.role.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        roleService.createRole({ name: 'admin', permissions: [] }),
      ).rejects.toMatchObject({
        code: 'ROLE_002',
        statusCode: 409,
      });
    });
  });

  describe('getRole', () => {
    it('returns role detail', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(roleRow());

      const result = await roleService.getRole('ROLE01');

      expect(result.name).toBe('admin');
      expect(result.permissions).toEqual(['user:read', 'role:read']);
    });

    it('throws ROLE_001 when not found', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(null);

      await expect(roleService.getRole('NOPE')).rejects.toMatchObject({
        code: 'ROLE_001',
        statusCode: 404,
      });
    });
  });

  describe('updateRole', () => {
    it('updates name and replaces permissions', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(
        roleRow({ name: 'operator' }),
      );
      mockPrisma.permission.findMany.mockResolvedValue([
        { id: 'PERM02', name: 'queue:read' },
      ]);
      mockPrisma.role.update.mockResolvedValue(
        roleRow({
          name: 'staff',
          rolePermissions: [{ permission: { name: 'queue:read' } }],
        }),
      );

      const result = await roleService.updateRole('ROLE01', {
        name: 'staff',
        permissions: ['queue:read'],
      });

      expect(mockPrisma.role.update).toHaveBeenCalledWith({
        where: { id: 'ROLE01' },
        data: {
          name: 'staff',
          rolePermissions: {
            deleteMany: {},
            create: [{ permissionId: 'PERM02' }],
          },
        },
        include: { rolePermissions: { include: { permission: true } } },
      });
      expect(result.name).toBe('staff');
      expect(result.permissions).toEqual(['queue:read']);
    });

    it('throws ROLE_003 when renaming the admin role', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(roleRow());

      await expect(
        roleService.updateRole('ROLE01', { name: 'manager' }),
      ).rejects.toMatchObject({
        code: 'ROLE_003',
        statusCode: 409,
      });
      expect(mockPrisma.role.update).not.toHaveBeenCalled();
    });

    it('throws ROLE_003 when removing a critical admin permission', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(roleRow());
      mockPrisma.permission.findMany.mockResolvedValue(
        permissionRows(['user:read']),
      );

      await expect(
        roleService.updateRole('ROLE01', { permissions: ['user:read'] }),
      ).rejects.toMatchObject({
        code: 'ROLE_003',
        statusCode: 409,
      });
      expect(mockPrisma.role.update).not.toHaveBeenCalled();
    });

    it('allows adding non-critical permissions to the admin role', async () => {
      const nextPermissions = [...adminCriticalPermissionNames, 'report:read'];
      mockPrisma.role.findUnique.mockResolvedValue(
        roleRow({
          rolePermissions: adminCriticalPermissionNames.map((name) => ({
            permission: { name },
          })),
        }),
      );
      mockPrisma.permission.findMany.mockResolvedValue(
        permissionRows(nextPermissions),
      );
      mockPrisma.role.update.mockResolvedValue(
        roleRow({
          rolePermissions: nextPermissions.map((name) => ({
            permission: { name },
          })),
        }),
      );

      const result = await roleService.updateRole('ROLE01', {
        permissions: nextPermissions,
      });

      expect(mockPrisma.role.update).toHaveBeenCalled();
      expect(result.permissions).toEqual(nextPermissions);
    });
  });

  describe('deleteRole', () => {
    it('deletes the role', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(
        roleRow({ name: 'operator' }),
      );
      mockPrisma.role.delete.mockResolvedValue(roleRow({ name: 'operator' }));

      await roleService.deleteRole('ROLE01');

      expect(mockPrisma.role.delete).toHaveBeenCalledWith({
        where: { id: 'ROLE01' },
      });
    });

    it('throws ROLE_003 when deleting the admin role', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(roleRow());

      await expect(roleService.deleteRole('ROLE01')).rejects.toMatchObject({
        code: 'ROLE_003',
        statusCode: 409,
      });
      expect(mockPrisma.role.delete).not.toHaveBeenCalled();
    });
  });

  describe('getRoleLookup', () => {
    it('returns role lookup rows', async () => {
      mockPrisma.role.findMany.mockResolvedValue([
        { name: 'admin' },
        { name: 'customer' },
      ]);

      const result = await roleService.getRoleLookup();

      expect(mockPrisma.role.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        select: { name: true },
      });
      expect(result).toEqual([
        { id: 'admin', label: 'admin' },
        { id: 'customer', label: 'customer' },
      ]);
    });
  });
});
