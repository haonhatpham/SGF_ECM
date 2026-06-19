import { Request, Response } from 'express';
import { LoginSchema } from './auth.request';
import * as authService from './auth.service';
import { RefreshTokenInvalidError } from '../../shared/errors/authErrors';
import { ValidationError } from '../../shared/errors/commonErrors';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_EXPIRES_MS,
} from './auth.constants';
import { createHttpOnlyCookieOptions } from '../../shared/utils/cookie.util';
import { serialize } from '../../shared/utils/response.util';

const REFRESH_COOKIE_BASE_OPTIONS =
  createHttpOnlyCookieOptions(REFRESH_COOKIE_PATH);

function setRefreshCookie(res: Response, plainRefreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, plainRefreshToken, {
    ...REFRESH_COOKIE_BASE_OPTIONS,
    maxAge: REFRESH_TOKEN_EXPIRES_MS,
  });
}

export async function loginController(
  req: Request,
  res: Response,
): Promise<void> {
  const body = LoginSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const result = await authService.login(body.data, {
    deviceName: req.headers['user-agent'],
    ipAddress: req.ip ?? req.socket.remoteAddress,
    userAgent: req.headers['user-agent'],
  });

  setRefreshCookie(res, result.plainRefreshToken);
  res
    .status(200)
    .json(serialize({ accessToken: result.accessToken, user: result.user }));
}

export async function refreshController(
  req: Request,
  res: Response,
): Promise<void> {
  const plainToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (!plainToken) {
    throw new RefreshTokenInvalidError();
  }

  const result = await authService.refresh(plainToken);
  setRefreshCookie(res, result.plainRefreshToken);
  res.status(200).json(serialize({ accessToken: result.accessToken }));
}

export async function meController(req: Request, res: Response): Promise<void> {
  const user = await authService.me(req.user!.sub);
  res.status(200).json(serialize(user));
}

export async function logoutController(
  req: Request,
  res: Response,
): Promise<void> {
  await authService.logout(req.user!.sid);
  res.clearCookie(REFRESH_COOKIE_NAME, REFRESH_COOKIE_BASE_OPTIONS);
  res.status(204).send();
}
