import { Request, Response } from 'express';
import { LoginSchema } from './auth.schema';
import * as authService from './auth.service';
import { AppError } from '../../shared/errors/AppError';
import { ERROR_CODES } from '../../shared/constants/error-codes';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH, REFRESH_TOKEN_EXPIRES_MS } from './auth.constants';
import { createHttpOnlyCookieOptions } from '../../shared/utils/cookie.util';

const REFRESH_COOKIE_BASE_OPTIONS = createHttpOnlyCookieOptions(REFRESH_COOKIE_PATH);

export async function loginController(req: Request, res: Response) {
  const body = LoginSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(ERROR_CODES.VALIDATION, 'Validation error', 400, body.error.flatten());
  }

  const result = await authService.login(body.data, {
    deviceName: req.headers['user-agent'],
    ipAddress: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers['user-agent'],
  });

  res.cookie(REFRESH_COOKIE_NAME, result.plainRefreshToken, {
    ...REFRESH_COOKIE_BASE_OPTIONS,
    maxAge: REFRESH_TOKEN_EXPIRES_MS,
  });
  res.status(200).json({
    success: true,
    data: { accessToken: result.accessToken, user: result.user },
    message: 'Login successful',
  });
}

export async function refreshController(req: Request, res: Response) {
  const plainToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (!plainToken) {
    throw new AppError(ERROR_CODES.TOKEN_INVALID, 'Token invalid or missing', 401);
  }

  const result = await authService.refresh(plainToken);
  res.status(200).json({
    success: true,
    data: { accessToken: result.accessToken },
    message: 'Token refreshed',
  });
}

export async function meController(req: Request, res: Response) {
  const user = await authService.me(req.user!.sub);
  res.status(200).json({
    success: true,
    data: user,
    message: 'User profile retrieved',
  });
}

export async function logoutController(req: Request, res: Response) {
  await authService.logout(req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined);

  res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_BASE_OPTIONS);

  res.status(200).json({
    success: true,
    data: null,
    message: 'Logged out successfully',
  });
}
