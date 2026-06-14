import { Request, Response } from 'express';
import {
  loginController,
  refreshController,
  meController,
  logoutController,
} from '../auth.controller';
import * as authService from '../auth.service';

jest.mock('../auth.service', () => ({
  login: jest.fn(),
  refresh: jest.fn(),
  me: jest.fn(),
  logout: jest.fn(),
}));

jest.mock('../../../config/app', () => ({
  appConfig: { isProduction: false },
}));

const mockService = authService as jest.Mocked<typeof authService>;

function makeReq(overrides: Partial<Request> = {}): Partial<Request> {
  return {
    body: {},
    cookies: {},
    headers: {},
    ip: '127.0.0.1',
    socket: { remoteAddress: '127.0.0.1' } as any,
    ...overrides,
  };
}

function makeRes() {
  const res = {} as any;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  return res as jest.Mocked<Response>;
}

describe('AuthController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('loginController', () => {
    it('should return 200 with accessToken and set httpOnly cookie on valid credentials', async () => {
      const req = makeReq({
        body: { email: 'user@example.com', password: 'password123' },
        headers: { 'user-agent': 'Mozilla/5.0' },
      });
      const res = makeRes();

      mockService.login.mockResolvedValue({
        accessToken: 'access_token',
        plainRefreshToken: 'plain_refresh',
        user: { id: '1', email: 'user@example.com', fullName: 'Test User', roles: ['customer'] },
      });

      await loginController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          accessToken: 'access_token',
          user: { id: '1', email: 'user@example.com', fullName: 'Test User', roles: ['customer'] },
        },
        message: 'Login successful',
      });
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'plain_refresh',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth/refresh' }),
      );
    });

    it('should throw SYS_002 when email is missing', async () => {
      const req = makeReq({ body: { password: 'password123' } });
      const res = makeRes();

      await expect(loginController(req as Request, res as Response)).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });

    it('should throw SYS_002 when email format is invalid', async () => {
      const req = makeReq({ body: { email: 'not-an-email', password: 'password123' } });
      const res = makeRes();

      await expect(loginController(req as Request, res as Response)).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });

    it('should throw SYS_002 when password is shorter than 8 characters', async () => {
      const req = makeReq({ body: { email: 'user@example.com', password: 'short' } });
      const res = makeRes();

      await expect(loginController(req as Request, res as Response)).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });

    it('should pass ip and userAgent metadata to authService.login', async () => {
      const req = makeReq({
        body: { email: 'user@example.com', password: 'password123' },
        headers: { 'user-agent': 'Mozilla/5.0' },
        ip: '192.168.1.1',
      });
      const res = makeRes();

      mockService.login.mockResolvedValue({
        accessToken: 'token',
        plainRefreshToken: 'refresh',
        user: { id: '1', email: 'user@example.com', fullName: 'Test', roles: [] },
      });

      await loginController(req as Request, res as Response);

      expect(mockService.login).toHaveBeenCalledWith(
        { email: 'user@example.com', password: 'password123' },
        expect.objectContaining({ ipAddress: '192.168.1.1', userAgent: 'Mozilla/5.0' }),
      );
    });
  });

  describe('refreshController', () => {
    it('should return 200 with new accessToken', async () => {
      const req = makeReq({ cookies: { refreshToken: 'plain_token' } });
      const res = makeRes();

      mockService.refresh.mockResolvedValue({ accessToken: 'new_token' });

      await refreshController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: { accessToken: 'new_token' },
        message: 'Token refreshed',
      });
    });

    it('should throw AUTH_003 when refreshToken cookie is missing', async () => {
      const req = makeReq({ cookies: {} });
      const res = makeRes();

      await expect(refreshController(req as Request, res as Response)).rejects.toMatchObject({
        code: 'AUTH_003',
        statusCode: 401,
      });
    });
  });

  describe('meController', () => {
    it('should return 200 with user profile', async () => {
      const req = makeReq() as any;
      req.user = { sub: '1', roles: ['customer'] };
      const res = makeRes();

      mockService.me.mockResolvedValue({
        id: '1',
        email: 'user@example.com',
        fullName: 'Test User',
        phone: null,
        roles: ['customer'],
        isActive: true,
        createdAt: new Date(),
      });

      await meController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, message: 'User profile retrieved' }),
      );
      expect(mockService.me).toHaveBeenCalledWith('1');
    });
  });

  describe('logoutController', () => {
    it('should call logout, clear cookie, and return 200', async () => {
      const req = makeReq({ cookies: { refreshToken: 'plain_token' } });
      const res = makeRes();

      mockService.logout.mockResolvedValue(undefined);

      await logoutController(req as Request, res as Response);

      expect(mockService.logout).toHaveBeenCalledWith('plain_token');
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({ httpOnly: true, path: '/api/v1/auth/refresh' }),
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: null,
        message: 'Logged out successfully',
      });
    });

    it('should still return 200 when no cookie is present (idempotent)', async () => {
      const req = makeReq({ cookies: {} });
      const res = makeRes();

      mockService.logout.mockResolvedValue(undefined);

      await logoutController(req as Request, res as Response);

      expect(mockService.logout).toHaveBeenCalledWith(undefined);
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
