import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../../config/jwt';
import { AppError } from '../errors/AppError';
import { TokenExpiredError, TokenInvalidError } from '../errors/authErrors';
import { JwtPayload } from '../types/jwt-payload.type';

const BEARER_PREFIX = 'Bearer ';

function isJwtPayload(value: unknown): value is JwtPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { sub?: unknown }).sub === 'string' &&
    Array.isArray((value as { roles?: unknown }).roles) &&
    (value as { roles: unknown[] }).roles.every(
      (role) => typeof role === 'string',
    ) &&
    typeof (value as { sid?: unknown }).sid === 'string'
  );
}

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header?.startsWith(BEARER_PREFIX)) {
    throw new TokenInvalidError('Token invalid or missing');
  }

  try {
    const token = header.slice(BEARER_PREFIX.length);
    const payload = jwt.verify(token, jwtConfig.secret);
    if (!isJwtPayload(payload)) {
      throw new TokenInvalidError();
    }
    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof AppError) throw error;

    // Only a genuinely expired token is AUTH_002; everything else (malformed,
    // bad signature, etc.) is AUTH_003.
    if (error instanceof jwt.TokenExpiredError) {
      throw new TokenExpiredError();
    }
    throw new TokenInvalidError();
  }
}
