import * as authService from '../auth.service';
import prisma from '../../../config/database';
import * as hashUtil from '../../../shared/utils/hash.util';
import jwt from 'jsonwebtoken';

jest.mock('../../../config/database', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn() },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

jest.mock('../../../config/jwt', () => ({
  jwtConfig: { secret: 'test-secret', expiresIn: '15m' },
}));

jest.mock('../../../shared/utils/hash.util');
jest.mock('jsonwebtoken');

const mockPrisma = prisma as any;

const mockUser = {
  id: BigInt(1),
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
  beforeEach(() => jest.clearAllMocks());

  describe('login', () => {
    const input = { email: 'user@example.com', password: 'password123' };
    const meta = { deviceName: 'Chrome', ipAddress: '127.0.0.1', userAgent: 'Mozilla/5.0' };

    it('should return accessToken, plainRefreshToken, and user on valid credentials', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(true);
      (hashUtil.generateToken as jest.Mock).mockReturnValue('plain_token');
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      (jwt.sign as jest.Mock).mockReturnValue('access_token');
      mockPrisma.refreshToken.create.mockResolvedValue({});

      const result = await authService.login(input, meta);

      expect(result.accessToken).toBe('access_token');
      expect(result.plainRefreshToken).toBe('plain_token');
      expect(result.user).toMatchObject({
        email: 'user@example.com',
        fullName: 'Test User',
        roles: ['customer'],
      });
    });

    it('should create a refresh token record with correct userId and tokenHash', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(true);
      (hashUtil.generateToken as jest.Mock).mockReturnValue('plain_token');
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      (jwt.sign as jest.Mock).mockReturnValue('access_token');
      mockPrisma.refreshToken.create.mockResolvedValue({});

      await authService.login(input, meta);

      expect(mockPrisma.refreshToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: mockUser.id,
            tokenHash: 'hashed_token',
            deviceName: 'Chrome',
            ipAddress: '127.0.0.1',
          }),
        }),
      );
    });

    it('should throw AUTH_001 when user is not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.login(input, meta)).rejects.toMatchObject({
        code: 'AUTH_001',
        statusCode: 401,
      });
    });

    it('should throw AUTH_001 when password is incorrect', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(input, meta)).rejects.toMatchObject({
        code: 'AUTH_001',
        statusCode: 401,
      });
    });

    it('should throw AUTH_001 when user is deactivated', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ ...mockUser, isActive: false });
      (hashUtil.comparePassword as jest.Mock).mockResolvedValue(true);

      await expect(authService.login(input, meta)).rejects.toMatchObject({
        code: 'AUTH_001',
        statusCode: 401,
      });
    });
  });

  describe('refresh', () => {
    const mockRecord = {
      isRevoked: false,
      expiresAt: new Date(Date.now() + 1_000_000),
      user: {
        id: BigInt(1),
        isActive: true,
        userRoles: [{ role: { name: 'customer' } }],
      },
    };

    it('should return new accessToken on valid refresh token', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.findUnique.mockResolvedValue(mockRecord);
      (jwt.sign as jest.Mock).mockReturnValue('new_access_token');

      const result = await authService.refresh('plain_token');

      expect(result.accessToken).toBe('new_access_token');
    });

    it('should throw AUTH_003 when token not found', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({ code: 'AUTH_003' });
    });

    it('should throw AUTH_003 when token is revoked', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.findUnique.mockResolvedValue({ ...mockRecord, isRevoked: true });

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({ code: 'AUTH_003' });
    });

    it('should throw AUTH_002 when token is expired', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...mockRecord,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({ code: 'AUTH_002' });
    });

    it('should throw AUTH_003 when user is deactivated', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.findUnique.mockResolvedValue({
        ...mockRecord,
        user: { ...mockRecord.user, isActive: false },
      });

      await expect(authService.refresh('plain_token')).rejects.toMatchObject({ code: 'AUTH_003' });
    });
  });

  describe('me', () => {
    it('should return user profile without passwordHash', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(mockUser);

      const result = await authService.me('1');

      expect(result).toMatchObject({
        email: 'user@example.com',
        fullName: 'Test User',
        roles: ['customer'],
        isActive: true,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('should throw AUTH_003 when user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.me('999')).rejects.toMatchObject({ code: 'AUTH_003' });
    });

    it('should throw AUTH_003 when user is deactivated', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ ...mockUser, isActive: false });

      await expect(authService.me('1')).rejects.toMatchObject({ code: 'AUTH_003' });
    });
  });

  describe('logout', () => {
    it('should set isRevoked = true for the matching token', async () => {
      (hashUtil.hashToken as jest.Mock).mockReturnValue('hashed_token');
      mockPrisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      await authService.logout('plain_token');

      expect(mockPrisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { tokenHash: 'hashed_token' },
        data: { isRevoked: true },
      });
    });

    it('should do nothing when token is undefined', async () => {
      await authService.logout(undefined);

      expect(mockPrisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });
  });
});
