import { Request, Response, NextFunction } from 'express';
import { requirePermission } from '../requirePermission';
import prisma from '../../../config/database';

jest.mock('../../../config/database', () => ({
  __esModule: true,
  default: {
    user: { findUnique: jest.fn() },
  },
}));

const mockPrisma = prisma as any;

function userWith(permissionNames: string[], isActive = true) {
  return {
    isActive,
    userRoles: [
      {
        role: {
          rolePermissions: permissionNames.map((name) => ({
            permission: { name },
          })),
        },
      },
    ],
  };
}

function makeReq(sub?: string): Partial<Request> {
  return sub ? { user: { sub, roles: [], sid: 'root' } } : {};
}

const res = {} as Response;

describe('requirePermission', () => {
  beforeEach(() => jest.clearAllMocks());

  it('calls next() when the user has the required permission', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(
      userWith(['queue:create', 'queue:read']),
    );
    const next = jest.fn() as NextFunction;

    await requirePermission('queue:create')(
      makeReq('u1') as Request,
      res,
      next,
    );

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('resolves the union of permissions across multiple roles', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      isActive: true,
      userRoles: [
        { role: { rolePermissions: [{ permission: { name: 'queue:read' } }] } },
        { role: { rolePermissions: [{ permission: { name: 'queue:call' } }] } },
      ],
    });
    const next = jest.fn() as NextFunction;

    await requirePermission('queue:call')(makeReq('u1') as Request, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('throws AUTH_004 when the user lacks the required permission', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(userWith(['queue:read']));
    const next = jest.fn() as NextFunction;

    await expect(
      requirePermission('queue:call')(makeReq('u1') as Request, res, next),
    ).rejects.toMatchObject({ code: 'AUTH_004', statusCode: 403 });
    expect(next).not.toHaveBeenCalled();
  });

  it('throws AUTH_005 when the account is deactivated', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(
      userWith(['queue:create'], false),
    );
    const next = jest.fn() as NextFunction;

    await expect(
      requirePermission('queue:create')(makeReq('u1') as Request, res, next),
    ).rejects.toMatchObject({ code: 'AUTH_005', statusCode: 403 });
  });

  it('throws AUTH_003 when there is no authenticated user', async () => {
    const next = jest.fn() as NextFunction;

    await expect(
      requirePermission('queue:create')(makeReq() as Request, res, next),
    ).rejects.toMatchObject({ code: 'AUTH_003', statusCode: 401 });
  });

  it('throws AUTH_003 when the user no longer exists', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    const next = jest.fn() as NextFunction;

    await expect(
      requirePermission('queue:create')(makeReq('u1') as Request, res, next),
    ).rejects.toMatchObject({ code: 'AUTH_003', statusCode: 401 });
  });
});
