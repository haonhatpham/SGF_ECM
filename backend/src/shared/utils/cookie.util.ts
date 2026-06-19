import { CookieOptions } from 'express';
import { appConfig } from '../../config/app';

export function createHttpOnlyCookieOptions(path: string): CookieOptions {
  return {
    httpOnly: true,
    secure: appConfig.isProduction,
    sameSite: 'strict',
    path,
  };
}
