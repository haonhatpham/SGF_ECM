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

// auth.constants -> config/jwt -> config/env; mock jwt so the controller spec
// never loads real env config.
jest.mock('../../../config/jwt', () => ({
  jwtConfig: { refreshExpiresMs: 7 * 24 * 60 * 60 * 1000 },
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
  res.send = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  return res as jest.Mocked<Response>;
}

describe('AuthController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('loginController', () => {
    it('returns 200 with { data } envelope and sets the httpOnly refresh cookie', async () => {
      const req = makeReq({
        body: { email: 'user@example.com', password: 'password123' },
        headers: { 'user-agent': 'Mozilla/5.0' },
      });
      const res = makeRes();

      mockService.login.mockResolvedValue({
        accessToken: 'access_token',
        plainRefreshToken: 'plain_refresh',
        user: {
          id: 'U1',
          email: 'user@example.com',
          fullName: 'Test User',
          roles: ['customer'],
        },
      });

      await loginController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: {
          accessToken: 'access_token',
          user: {
            id: 'U1',
            email: 'user@example.com',
            fullName: 'Test User',
            roles: ['customer'],
          },
        },
      });
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'plain_refresh',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/refresh',
        }),
      );
    });

    it('throws SYS_002 when the body is invalid', async () => {
      const req = makeReq({
        body: { email: 'not-an-email', password: 'short' },
      });
      const res = makeRes();

      await expect(
        loginController(req as Request, res as Response),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('refreshController', () => {
    it('returns 200 with { data } and rotates the refresh cookie', async () => {
      const req = makeReq({ cookies: { refreshToken: 'old_token' } });
      const res = makeRes();

      mockService.refresh.mockResolvedValue({
        accessToken: 'new_token',
        plainRefreshToken: 'new_refresh',
      });

      await refreshController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: { accessToken: 'new_token' },
      });
      expect(res.cookie).toHaveBeenCalledWith(
        'refreshToken',
        'new_refresh',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/refresh',
        }),
      );
    });

    it('throws AUTH_006 when the refresh cookie is missing', async () => {
      const req = makeReq({ cookies: {} });
      const res = makeRes();

      await expect(
        refreshController(req as Request, res as Response),
      ).rejects.toMatchObject({
        code: 'AUTH_006',
        statusCode: 401,
      });
    });
  });

  describe('meController', () => {
    it('returns 200 with { data } user profile', async () => {
      const req = makeReq() as any;
      req.user = { sub: 'U1', roles: ['customer'], sid: 'root' };
      const res = makeRes();

      const profile = {
        id: 'U1',
        email: 'user@example.com',
        fullName: 'Test User',
        roles: ['customer'],
        isActive: true as const,
        createdAt: new Date(),
      };
      mockService.me.mockResolvedValue(profile);

      await meController(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: profile });
      expect(mockService.me).toHaveBeenCalledWith('U1');
    });
  });

  describe('logoutController', () => {
    it('revokes via sid, clears cookie, and returns 204 with no body', async () => {
      const req = makeReq() as any;
      req.user = { sub: 'U1', roles: ['customer'], sid: 'root' };
      const res = makeRes();

      mockService.logout.mockResolvedValue(undefined);

      await logoutController(req as Request, res as Response);

      expect(mockService.logout).toHaveBeenCalledWith('root');
      expect(res.clearCookie).toHaveBeenCalledWith(
        'refreshToken',
        expect.objectContaining({
          httpOnly: true,
          path: '/api/v1/auth/refresh',
        }),
      );
      expect(res.status).toHaveBeenCalledWith(204);
      expect(res.send).toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });
});
