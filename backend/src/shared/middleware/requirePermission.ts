import { Request, Response, NextFunction } from 'express';
import prisma from '../../config/database';
import type { Permission } from '../constants/permissions';
import {
  AccountDeactivatedError,
  InsufficientPermissionsError,
  TokenInvalidError,
} from '../errors/authErrors';

export function requirePermission(requiredPermission: Permission) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const userId = req.user?.sub;
    if (!userId) {
      throw new TokenInvalidError('Token invalid or missing');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        isActive: true,
        userRoles: {
          select: {
            role: {
              select: {
                rolePermissions: {
                  select: {
                    permission: {
                      select: { name: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new TokenInvalidError('Token invalid or missing');
    }
    if (!user.isActive) {
      throw new AccountDeactivatedError();
    }

    const permissions = new Set(
      user.userRoles.flatMap((userRole) =>
        userRole.role.rolePermissions.map(
          (rolePermission) => rolePermission.permission.name,
        ),
      ),
    );

    if (!permissions.has(requiredPermission)) {
      throw new InsufficientPermissionsError();
    }

    next();
  };
}
