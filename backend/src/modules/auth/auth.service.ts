import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import prisma from '../../config/database';
import { jwtConfig } from '../../config/jwt';
import {
  comparePassword,
  generateToken,
  hashToken,
} from '../../shared/utils/hash.util';
import { generateId } from '../../shared/utils/id.util';
import {
  AccountDeactivatedError,
  InvalidCredentialsError,
  RefreshTokenInvalidError,
  TokenInvalidError,
} from '../../shared/errors/authErrors';
import { REFRESH_TOKEN_EXPIRES_MS } from './auth.constants';
import type { LoginInput } from './auth.request';

interface LoginMeta {
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
}

type TxClient = Prisma.TransactionClient | PrismaClient;

const CHAIN_WALK_LIMIT = 100;

function signAccessToken(sub: string, roles: string[], sid: string): string {
  return jwt.sign({ sub, roles, sid }, jwtConfig.secret, {
    expiresIn: jwtConfig.expiresIn as SignOptions['expiresIn'],
  });
}

function refreshExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_EXPIRES_MS);
}

// Walk backward through the rotation chain (predecessor = the row whose
// replacedById points at the current row) to the root token. `sid` is the root.
async function findRootId(client: TxClient, fromId: string): Promise<string> {
  let rootId = fromId;
  for (let i = 0; i < CHAIN_WALK_LIMIT; i += 1) {
    const predecessor = await client.refreshToken.findFirst({
      where: { replacedById: rootId },
      select: { id: true },
    });
    if (!predecessor) break;
    rootId = predecessor.id;
  }
  return rootId;
}

interface ChainNode {
  id: string;
  replacedById: string | null;
  revokedAt: Date | null;
}

// Walk forward from a chain root to the active (non-replaced) tail token.
async function findActiveTailId(
  client: TxClient,
  rootId: string,
): Promise<string | null> {
  let current: ChainNode | null = await client.refreshToken.findUnique({
    where: { id: rootId },
    select: { id: true, replacedById: true, revokedAt: true },
  });
  if (!current) return null;

  let guard = 0;
  while (current.replacedById !== null && guard < CHAIN_WALK_LIMIT) {
    const successor: ChainNode | null = await client.refreshToken.findUnique({
      where: { id: current.replacedById },
      select: { id: true, replacedById: true, revokedAt: true },
    });
    if (!successor) break;
    current = successor;
    guard += 1;
  }

  return current.revokedAt === null ? current.id : null;
}

export async function login(input: LoginInput, meta: LoginMeta) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { userRoles: { include: { role: true } } },
  });

  if (!user || !(await comparePassword(input.password, user.passwordHash))) {
    throw new InvalidCredentialsError();
  }
  if (!user.isActive) {
    throw new AccountDeactivatedError();
  }

  const roles = user.userRoles.map((ur) => ur.role.name);

  // The first refresh token of a chain is its own root, so sid is its id.
  const refreshTokenId = generateId();
  const plainRefreshToken = generateToken();

  await prisma.refreshToken.create({
    data: {
      id: refreshTokenId,
      userId: user.id,
      tokenHash: hashToken(plainRefreshToken),
      expiresAt: refreshExpiry(),
      deviceName: meta.deviceName?.substring(0, 100),
      ipAddress: meta.ipAddress?.substring(0, 45),
      userAgent: meta.userAgent?.substring(0, 255),
    },
  });

  const accessToken = signAccessToken(user.id, roles, refreshTokenId);

  return {
    accessToken,
    plainRefreshToken,
    user: { id: user.id, email: user.email, fullName: user.fullName, roles },
  };
}

export async function refresh(plainToken: string) {
  return prisma.$transaction(async (tx) => {
    const record = await tx.refreshToken.findUnique({
      where: { tokenHash: hashToken(plainToken) },
      include: {
        user: { include: { userRoles: { include: { role: true } } } },
      },
    });

    if (!record) {
      throw new RefreshTokenInvalidError();
    }

    // Reuse of an already-rotated/revoked token: treat as theft and revoke the
    // active token in the same chain, then reject.
    if (record.revokedAt !== null) {
      const rootId = await findRootId(tx, record.id);
      const activeTailId = await findActiveTailId(tx, rootId);
      if (activeTailId) {
        await tx.refreshToken.update({
          where: { id: activeTailId },
          data: { revokedAt: new Date() },
        });
      }
      throw new RefreshTokenInvalidError('Refresh token reused or revoked');
    }

    if (record.expiresAt < new Date()) {
      throw new RefreshTokenInvalidError('Refresh token expired');
    }
    if (!record.user.isActive) {
      throw new AccountDeactivatedError();
    }

    const roles = record.user.userRoles.map((ur) => ur.role.name);
    const rootId = await findRootId(tx, record.id);

    const newTokenId = generateId();
    const newPlainToken = generateToken();

    // Create the replacement first so the old row's replacedById FK is valid.
    await tx.refreshToken.create({
      data: {
        id: newTokenId,
        userId: record.userId,
        tokenHash: hashToken(newPlainToken),
        expiresAt: refreshExpiry(),
        deviceName: record.deviceName,
        ipAddress: record.ipAddress,
        userAgent: record.userAgent,
      },
    });

    const rotation = await tx.refreshToken.updateMany({
      where: {
        id: record.id,
        revokedAt: null,
        replacedById: null,
      },
      data: { revokedAt: new Date(), replacedById: newTokenId },
    });
    if (rotation.count !== 1) {
      throw new RefreshTokenInvalidError('Refresh token reused or revoked');
    }

    const accessToken = signAccessToken(record.userId, roles, rootId);

    return { accessToken, plainRefreshToken: newPlainToken };
  });
}

export async function logout(sid: string): Promise<void> {
  const activeTailId = await findActiveTailId(prisma, sid);
  if (!activeTailId) return;

  await prisma.refreshToken.update({
    where: { id: activeTailId },
    data: { revokedAt: new Date() },
  });
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { userRoles: { include: { role: true } } },
  });

  if (!user) {
    throw new TokenInvalidError();
  }
  if (!user.isActive) {
    throw new AccountDeactivatedError();
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    roles: user.userRoles.map((ur) => ur.role.name),
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
