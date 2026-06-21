import * as permissionService from '../permission.service';
import prisma from '../../../config/database';
import { Pageable } from '../../../shared/pagination';

jest.mock('../../../config/database', () => ({
  __esModule: true,
  default: {
    permission: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

const mockPrisma = prisma as any;

function permissionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'PERM01',
    name: 'user:read',
    description: 'View users',
    createdAt: new Date('2026-06-18T02:00:00.000Z'),
    ...overrides,
  };
}

describe('PermissionService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listPermissions', () => {
    it('returns paginated permissions', async () => {
      mockPrisma.permission.findMany.mockResolvedValue([permissionRow()]);
      mockPrisma.permission.count.mockResolvedValue(1);

      const result = await permissionService.listPermissions({
        search: 'user',
        pageable: Pageable.from(2, 8, '-createdAt'),
      });

      const expectedWhere = {
        OR: [
          { name: { contains: 'user', mode: 'insensitive' } },
          { description: { contains: 'user', mode: 'insensitive' } },
        ],
      };
      expect(mockPrisma.permission.findMany).toHaveBeenCalledWith({
        where: expectedWhere,
        orderBy: [{ createdAt: 'desc' }],
        skip: 8,
        take: 8,
      });
      expect(result.items[0]).toEqual({
        id: 'PERM01',
        name: 'user:read',
        description: 'View users',
        createdAt: '2026-06-18T02:00:00.000Z',
      });
    });
  });

  describe('getPermissionLookup', () => {
    it('returns permission lookup rows', async () => {
      mockPrisma.permission.findMany.mockResolvedValue([
        { name: 'role:read' },
        { name: 'user:read' },
      ]);

      const result = await permissionService.getPermissionLookup();

      expect(mockPrisma.permission.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
        select: { name: true },
      });
      expect(result).toEqual([
        { id: 'role:read', label: 'role:read' },
        { id: 'user:read', label: 'user:read' },
      ]);
    });
  });
});
