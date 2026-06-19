import { AUTH_BASE_PATH } from '../../shared/constants/api';

// Route sub-paths under AUTH_BASE_PATH (/api/v1/auth).
export const AUTH_ROUTES = {
  LOGIN: '/login',
  REFRESH: '/refresh',
  ME: '/me',
  LOGOUT: '/logout',
} as const;

// Refresh token cookie. Path is scoped to the refresh endpoint so the cookie
// is only sent there.
export const REFRESH_COOKIE_NAME = 'refreshToken';
export const REFRESH_COOKIE_PATH = `${AUTH_BASE_PATH}${AUTH_ROUTES.REFRESH}`;

// 7 days — shared by the DB record (expiresAt) and the cookie (maxAge).
export const REFRESH_TOKEN_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000;
