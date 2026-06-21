import * as userService from '../user.service';
import prisma from '../../../config/database';
import * as hashUtil from '../../../shared/utils/hash.util';
import * as idUtil from '../../../shared/utils/id.util';
import { Pageable } from '../../../shared/pagination';

jest.mock('../../../config/database', () => {
  const role = {
    findMany: jest.fn(),
  };
  const user = {
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      role,
      user,
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ role, user }),
      ),
    },
  };
});

jest.mock('../../../shared/utils/hash.util');
jest.mock('../../../shared/utils/id.util');

const mockPrisma = prisma as any;

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'USER01',
    email: 'admin@example.com',
    passwordHash: 'hashed_pw',
    fullName: 'Admin User',
    phone: '0123456789',
    isActive: true,
    createdAt: new Date('2026-06-18T02:00:00.000Z'),
    updatedAt: new Date('2026-06-18T03:00:00.000Z'),
    userRoles: [{ role: { name: 'admin' } }],
    ...overrides,
  };
}

describe('UserService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (idUtil.generateId as jest.Mock).mockReturnValue('USER01');
    (hashUtil.hashPassword as jest.Mock).mockResolvedValue('hashed_pw');
  });

  describe('listUsers', () => {
    it('returns paginated users without passwordHash', async () => {
      mockPrisma.user.findMany.mockResolvedValue([userRow()]);
      mockPrisma.user.count.mockResolvedValue(1);

      const result = await userService.listUsers();

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: {},
        include: { userRoles: { include: { role: true } } },
        orderBy: [{ createdAt: 'desc' }],
        skip: 0,
        take: 20,
      });
      expect(result.items[0]).toEqual({
        id: 'USER01',
        email: 'admin@example.com',
        fullName: 'Admin User',
        phone: '0123456789',
        roles: ['admin'],
        isActive: true,
        createdAt: '2026-06-18T02:00:00.000Z',
        updatedAt: '2026-06-18T03:00:00.000Z',
      });
      expect(result.items[0]).not.toHaveProperty('passwordHash');
      expect(result.total).toBe(1);
    });

    it('applies search, role, isActive, pagination, and sort filters', async () => {
      mockPrisma.user.findMany.mockResolvedValue([userRow()]);
      mockPrisma.user.count.mockResolvedValue(13);

      const result = await userService.listUsers({
        search: 'admin',
        role: 'admin',
        isActive: true,
        pageable: Pageable.from(2, 8, '-email'),
      });

      const expectedWhere = {
        OR: [
          { email: { contains: 'admin', mode: 'insensitive' } },
          { fullName: { contains: 'admin', mode: 'insensitive' } },
          { phone: { contains: 'admin', mode: 'insensitive' } },
        ],
        userRoles: { some: { role: { name: 'admin' } } },
        isActive: true,
      };
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith({
        where: expectedWhere,
        include: { userRoles: { include: { role: true } } },
        orderBy: [{ email: 'desc' }],
        skip: 8,
        take: 8,
      });
      expect(mockPrisma.user.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
      expect(result.total).toBe(13);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(8);
    });
  });

  describe('createUser', () => {
    it('hashes the password, creates a user, and assigns roles', async () => {
      mockPrisma.role.findMany.mockResolvedValue([
        { id: 'ROLE_ADMIN', name: 'admin' },
      ]);
      mockPrisma.user.create.mockResolvedValue(userRow());

      const result = await userService.createUser({
        email: 'admin@example.com',
        password: 'Admin123456!',
        fullName: 'Admin User',
        phone: '0123456789',
        roles: ['admin'],
      });

      expect(hashUtil.hashPassword).toHaveBeenCalledWith('Admin123456!');
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          id: 'USER01',
          email: 'admin@example.com',
          passwordHash: 'hashed_pw',
          fullName: 'Admin User',
          phone: '0123456789',
          userRoles: {
            create: [{ roleId: 'ROLE_ADMIN' }],
          },
        },
        include: { userRoles: { include: { role: true } } },
      });
      expect(result.roles).toEqual(['admin']);
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws USER_002 on duplicate email', async () => {
      mockPrisma.role.findMany.mockResolvedValue([
        { id: 'ROLE_ADMIN', name: 'admin' },
      ]);
      mockPrisma.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        userService.createUser({
          email: 'admin@example.com',
          password: 'Admin123456!',
          fullName: 'Admin User',
          roles: ['admin'],
        }),
      ).rejects.toMatchObject({
        code: 'USER_002',
        statusCode: 409,
      });
    });

    it('throws USER_001 when a requested role does not exist', async () => {
      mockPrisma.role.findMany.mockResolvedValue([]);

      await expect(
        userService.createUser({
          email: 'admin@example.com',
          password: 'Admin123456!',
          fullName: 'Admin User',
          roles: ['admin'],
        }),
      ).rejects.toMatchObject({
        code: 'USER_001',
        statusCode: 404,
      });
    });
  });

  describe('getUser', () => {
    it('returns a user detail without sensitive fields', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());

      const result = await userService.getUser('USER01');

      expect(result.id).toBe('USER01');
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws USER_001 when not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.getUser('NOPE')).rejects.toMatchObject({
        code: 'USER_001',
        statusCode: 404,
      });
    });
  });

  describe('updateUser', () => {
    it('updates scalar fields and roles transactionally', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(
        userRow({ userRoles: [{ role: { name: 'customer' } }] }),
      );
      mockPrisma.role.findMany.mockResolvedValue([
        { id: 'ROLE_OPERATOR', name: 'operator' },
      ]);
      mockPrisma.user.update.mockResolvedValue(
        userRow({
          fullName: 'Operator User',
          isActive: false,
          userRoles: [{ role: { name: 'operator' } }],
        }),
      );

      const result = await userService.updateUser('USER01', {
        fullName: 'Operator User',
        password: 'Operator123456!',
        phone: null,
        roles: ['operator'],
        isActive: false,
      });

      expect(hashUtil.hashPassword).toHaveBeenCalledWith('Operator123456!');
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'USER01' },
        data: {
          fullName: 'Operator User',
          phone: null,
          isActive: false,
          passwordHash: 'hashed_pw',
          userRoles: {
            deleteMany: {},
            create: [{ roleId: 'ROLE_OPERATOR' }],
          },
        },
        include: { userRoles: { include: { role: true } } },
      });
      expect(result.roles).toEqual(['operator']);
      expect(result.isActive).toBe(false);
    });

    it('preserves omitted password and roles', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());
      mockPrisma.user.update.mockResolvedValue(
        userRow({ fullName: 'Updated User' }),
      );

      await userService.updateUser('USER01', {
        fullName: 'Updated User',
      });

      expect(hashUtil.hashPassword).not.toHaveBeenCalled();
      expect(mockPrisma.role.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'USER01' },
        data: { fullName: 'Updated User' },
        include: { userRoles: { include: { role: true } } },
      });
    });

    it('throws USER_002 on duplicate email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());
      mockPrisma.user.update.mockRejectedValue({ code: 'P2002' });

      await expect(
        userService.updateUser('USER01', {
          email: 'taken@example.com',
        }),
      ).rejects.toMatchObject({
        code: 'USER_002',
        statusCode: 409,
      });
    });

    it('throws USER_003 when an admin removes their own admin role', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());

      await expect(
        userService.updateUser(
          'USER01',
          { roles: ['operator'] },
          'USER01',
        ),
      ).rejects.toMatchObject({
        code: 'USER_003',
        statusCode: 409,
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('throws USER_003 when an admin deactivates themselves', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());

      await expect(
        userService.updateUser('USER01', { isActive: false }, 'USER01'),
      ).rejects.toMatchObject({
        code: 'USER_003',
        statusCode: 409,
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('throws USER_003 when removing the last active admin role', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());
      mockPrisma.user.count.mockResolvedValue(1);

      await expect(
        userService.updateUser(
          'USER01',
          { roles: ['operator'] },
          'OTHER_ADMIN',
        ),
      ).rejects.toMatchObject({
        code: 'USER_003',
        statusCode: 409,
      });
      expect(mockPrisma.user.count).toHaveBeenCalledWith({
        where: {
          isActive: true,
          userRoles: { some: { role: { name: 'admin' } } },
        },
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('allows another admin to remove admin role when an active admin remains', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());
      mockPrisma.user.count.mockResolvedValue(2);
      mockPrisma.role.findMany.mockResolvedValue([
        { id: 'ROLE_OPERATOR', name: 'operator' },
      ]);
      mockPrisma.user.update.mockResolvedValue(
        userRow({ userRoles: [{ role: { name: 'operator' } }] }),
      );

      const result = await userService.updateUser(
        'USER01',
        { roles: ['operator'] },
        'OTHER_ADMIN',
      );

      expect(result.roles).toEqual(['operator']);
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });
  });

  describe('deactivateUser', () => {
    it('soft-deactivates the user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(
        userRow({ userRoles: [{ role: { name: 'operator' } }] }),
      );
      mockPrisma.user.update.mockResolvedValue(userRow({ isActive: false }));

      await userService.deactivateUser('USER01');

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'USER01' },
        data: { isActive: false },
      });
    });

    it('throws USER_003 when an admin deactivates themselves', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());

      await expect(
        userService.deactivateUser('USER01', 'USER01'),
      ).rejects.toMatchObject({
        code: 'USER_003',
        statusCode: 409,
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('throws USER_003 when deactivating the last active admin', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(userRow());
      mockPrisma.user.count.mockResolvedValue(1);

      await expect(
        userService.deactivateUser('USER01', 'OTHER_ADMIN'),
      ).rejects.toMatchObject({
        code: 'USER_003',
        statusCode: 409,
      });
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

});
