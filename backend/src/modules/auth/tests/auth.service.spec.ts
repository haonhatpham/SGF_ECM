import * as authService from '../auth.service';
import prisma from '../../../config/database';
import * as hashUtil from '../../../shared/utils/hash.util';
import * as idUtil from '../../../shared/utils/id.util';
import jwt from 'jsonwebtoken';

jest.mock('../../../config/database', () => {
  const refreshToken = {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      user: { findUnique: jest.fn() },
      refreshToken,
      // Interactive transaction runs the callback with the same mocked client.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ user: { findUnique: jest.fn() }, refreshToken }),
      ),
    },
  };
});

jest.mock('../../../config/jwt', () => ({
  jwtConfig: {
    secret: 'test-secret',
    expiresIn: '15m',
    refreshExpiresIn: '7d',
    refreshExpiresMs: 7 * 24 * 60 * 60 * 1000,
  },
}));

jest.mock('../../../shared/utils/hash.util');
jest.mock('../../../shared/utils/id.util');
jest.mock('jsonwebtoken');

const mockPrisma = prisma as any;

const mockUser = {
  id: 'USER01',
  email: 'user@example.com',
  passwordHash: 'hashed_pw',
  fullName: 'Test User',
  phone: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  userRoles: [{ role: { name: 'customer' } }],
};

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (idUtil.generateId as jest.Mock).mockReturnValue('TOKEN_ID_1');
    (hashUtil.generateToken as jest.Mock).mockReturnValue('plain_token');
    (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
    (jwt.sign as jest.Mock).mockReturnValue('access_token');
  });

  describe('login', () => {
    const input = { email: 'user@example.com', password: 'password123' };
    const meta = {
      deviceName: 'Chrome',
      ipAddress: '127.0.0.1',
      userAgent: 'Mozilla/5.0',
    };

    it('returns accessToken + refresh token and signs sid = root refresh-token id', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(true);
      mockPrisma.refreshToken.create.mockResolvedValue({});

      const result = await authService.login(input, meta);

      expect(result.accessToken).toBe('access_token');
      expect(result.plainRefreshToken).toBe('plain_token');
      expect(result.user).toMatchObject({ id: 'USER01', roles: ['customer'] });
      expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ id: 'TOKEN_ID_1', userId: 'USER01' }),
        }),
      );
      expect(jwt.sign).toHaveBeenCalledWith(
        { sub: 'USER01', roles: ['customer'], sid: 'TOKEN_ID_1' },
        'test-secret',
        expect.any(Object),
      );
    });

    it('throws AUTH_001 on wrong credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(input, meta)).rejects.toMatchObject({
        code: 'AUTH_001',
        statusCode: 401,
      });
    });

    it('throws AUTH_005 when the account is deactivated', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(true);

      await expect(authService.login(input, meta)).rejects.toMatchObject({
        code: 'AUTH_005',
        statusCode: 403,
      });
    });
  });

  describe('refresh', () => {
    const activeRecord = {
      id: 'TOKEN_ID_1',
      userId: 'USER01',
      revokedAt: null,
      replacedById: null,
      expiresAt: new Date(Date.now() + 1_000_000),
      deviceName: null,
      ipAddress: null,
      userAgent: null,
      user: {
        id: 'USER01',
        isActive: true,
        userRoles: [{ role: { name: 'customer' } }],
      },
    };

    it('rotates the token: revokes old + links replacement, returns new access + refresh token', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(activeRecord);
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null); // record is its own root
      (idUtil.generateId as jest.Mock).mockReturnValue('TOKEN_ID_2');
      (hashUtil.generateToken as jest.Mock).mockReturnValue('new_plain');
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.refreshToken.create.mockResolvedValue({});

      const result = await authService.refresh('plain_token');

      expect(result.accessToken).toBe('access_token');
      expect(result.plainRefreshToken).toBe('new_plain');
      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { id: 'TOKEN_ID_1', revokedAt: null, replacedById: null },
        data: { revokedAt: expect.any(Date), replacedById: 'TOKEN_ID_2' },
      });
      // sid preserved as the root token id
      expect(jwt.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sid: 'TOKEN_ID_1' }),
        'test-secret',
        expect.any(Object),
      );
    });

    it('throws AUTH_006 when the token is not found', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({
        code: 'AUTH_006',
        statusCode: 401,
      });
    });

    it('throws AUTH_006 and revokes the active token when a revoked token is reused', async () => {
      mockPrisma.refreshToken.findUnique
        .mockResolvedValueOnce({
          ...activeRecord,
          revokedAt: new Date(),
          replacedById: null,
        })
        .mockResolvedValue({
          id: 'TOKEN_ID_1',
          replacedById: null,
          revokedAt: null,
        });
      mockPrisma.refreshToken.findFirst.mockResolvedValue(null);
      mockPrisma.refreshToken.update.mockResolvedValue({});

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({
        code: 'AUTH_006',
      });
      expect(mockPrisma.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { revokedAt: expect.any(Date) } }),
      );
    });

    it('throws AUTH_006 when the token is expired', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...activeRecord,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({
        code: 'AUTH_006',
      });
    });

    it('throws AUTH_005 when the user is deactivated', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...activeRecord,
        user: { ...activeRecord.user, isActive: false },
      });

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({
        code: 'AUTH_005',
        statusCode: 403,
      });
    });
  });

  describe('logout', () => {
    it('revokes the active tail token of the chain identified by sid', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        id: 'TOKEN_ID_1',
        replacedById: null,
        revokedAt: null,
      });
      mockPrisma.refreshToken.update.mockResolvedValue({});

      await authService.logout('TOKEN_ID_1');

      expect(mockPrisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'TOKEN_ID_1' },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('does nothing when the chain has no active token', async () => {
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        id: 'TOKEN_ID_1',
        replacedById: null,
        revokedAt: new Date(),
      });

      await authService.logout('TOKEN_ID_1');

      expect(mockPrisma.refreshToken.update).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('returns the target user profile without passwordHash', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);

      const result = await authService.me('USER01');

      expect(result).toEqual({
        id: 'USER01',
        email: 'user@example.com',
        fullName: 'Test User',
        roles: ['customer'],
        isActive: true,
        createdAt: mockUser.createdAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws AUTH_003 when the user is not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.me('nope')).rejects.toMatchObject({
        code: 'AUTH_003',
      });
    });

    it('throws AUTH_005 when the account is deactivated', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      await expect(authService.me('USER01')).rejects.toMatchObject({
        code: 'AUTH_005',
        statusCode: 403,
      });
    });
  });
});
