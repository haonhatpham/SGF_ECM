import jwt, { type SignOptions } from 'jsonwebtoken';
import prisma from '../../config/database';
import { jwtConfig } from '../../config/jwt';
import { comparePassword, generateToken, hashToken } from '../../shared/utils/hash.util';
import { AppError } from '../../shared/errors/AppError';
import { ERROR_CODES } from '../../shared/constants/error-codes';
import { REFRESH_TOKEN_EXPIRES_MS } from './auth.constants';
import type { LoginInput } from './auth.schema';

interface LoginMeta {
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
}

export async function login(input: LoginInput, meta: LoginMeta) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { userRoles: { include: { role: true } } },
  });

  if (!user || !(await comparePassword(input.password, user.passwordHash)) || !user.isActive) {
    throw new AppError(ERROR_CODES.INVALID_CREDENTIALS, 'Invalid credentials', 401);
  }

  const roles = user.userRoles.map(ur => ur.role.name);

  const accessToken = jwt.sign(
    { sub: user.id.toString(), roles },
    jwtConfig.secret,
    { expiresIn: jwtConfig.expiresIn as SignOptions['expiresIn'] },
  );

  const plainRefreshToken = generateToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(plainRefreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRES_MS),
      deviceName: meta.deviceName?.substring(0, 100),
      ipAddress: meta.ipAddress?.substring(0, 45),
      userAgent: meta.userAgent?.substring(0, 255),
    },
  });

  return {
    accessToken,
    plainRefreshToken,
    user: { id: user.id.toString(), email: user.email, fullName: user.fullName, roles },
  };
}

export async function refresh(plainToken: string) {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(plainToken) },
    include: { user: { include: { userRoles: { include: { role: true } } } } },
  });

  if (!record || record.isRevoked) {
    throw new AppError(ERROR_CODES.TOKEN_INVALID, 'Token invalid or revoked', 401);
  }
  if (record.expiresAt < new Date()) {
    throw new AppError(ERROR_CODES.TOKEN_EXPIRED, 'Token expired', 401);
  }
  if (!record.user.isActive) {
    throw new AppError(ERROR_CODES.TOKEN_INVALID, 'Token invalid or revoked', 401);
  }

  const roles = record.user.userRoles.map(ur => ur.role.name);

  const accessToken = jwt.sign(
    { sub: record.user.id.toString(), roles },
    jwtConfig.secret,
    { expiresIn: jwtConfig.expiresIn as SignOptions['expiresIn'] },
  );

  return { accessToken };
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: BigInt(userId) },
    include: { userRoles: { include: { role: true } } },
  });

  if (!user || !user.isActive) {
    throw new AppError(ERROR_CODES.TOKEN_INVALID, 'Token invalid or revoked', 401);
  }

  return {
    id: user.id.toString(),
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    roles: user.userRoles.map(ur => ur.role.name),
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function logout(plainToken: string | undefined) {
  if (!plainToken) return;

  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(plainToken) },
    data: { isRevoked: true },
  });
}
