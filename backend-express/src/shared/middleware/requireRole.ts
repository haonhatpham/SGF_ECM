import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';
import { ERROR_CODES } from '../constants/error-codes';

/**
 * Authorization guard — allow only users having at least one of the given roles.
 * Must run AFTER `authenticate` (relies on `req.user.roles`).
 *
 * Usage: router.get('/admin/x', authenticate, requireRole('admin'), handler)
 */
export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const roles = req.user?.roles ?? [];
    const allowed = roles.some(role => allowedRoles.includes(role));
    if (!allowed) {
      throw new AppError(ERROR_CODES.INSUFFICIENT_PERMISSIONS, 'Insufficient permissions', 403);
    }
    next();
  };
}
