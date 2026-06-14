import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../../config/jwt';
import { AppError } from '../errors/AppError';
import { ERROR_CODES } from '../constants/error-codes';
import { JwtPayload } from '../../features/auth/types/jwt-payload.type';

const BEARER_PREFIX = 'Bearer ';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith(BEARER_PREFIX)) {
    throw new AppError(ERROR_CODES.TOKEN_INVALID, 'Token invalid or missing', 401);
  }

  try {
    const token = header.slice(BEARER_PREFIX.length);
    const payload = jwt.verify(token, jwtConfig.secret) as JwtPayload;
    req.user = payload;
    next();
  } catch {
    throw new AppError(ERROR_CODES.TOKEN_EXPIRED, 'Token expired', 401);
  }
}
