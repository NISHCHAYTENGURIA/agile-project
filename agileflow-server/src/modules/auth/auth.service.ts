import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env';
import { getStore } from '../../config/redis';
import { IUser, User } from '../../models/User';
import { AppError } from '../../utils/errors';

interface StoredRefreshToken {
  userId: string;
  familyId: string;
  used: boolean;
  expiresAt: number;
}

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function refreshKey(tokenHash: string): string {
  return `rt:${tokenHash}`;
}

function familyKey(familyId: string): string {
  return `rt_family:${familyId}`;
}

function userFamiliesKey(userId: string): string {
  return `rt_user:${userId}`;
}

function ttlSeconds(): number {
  return env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
}

export function signAccessToken(user: Pick<IUser, '_id' | 'email' | 'role'>): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    }
  );
}

async function issueRefreshToken(userId: string, existingFamilyId?: string): Promise<string> {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(rawToken);
  const familyId = existingFamilyId ?? uuidv4();
  const ttl = ttlSeconds();

  const record: StoredRefreshToken = {
    userId,
    familyId,
    used: false,
    expiresAt: Date.now() + ttl * 1000,
  };

  const store = getStore();
  await store.set(refreshKey(tokenHash), JSON.stringify(record), ttl);
  await store.sadd(familyKey(familyId), tokenHash);
  await store.sadd(userFamiliesKey(userId), familyId);

  return rawToken;
}

export async function revokeTokenFamily(familyId: string): Promise<void> {
  const store = getStore();
  const hashes = await store.smembers(familyKey(familyId));
  if (hashes.length > 0) {
    await store.del(...hashes.map(refreshKey));
  }
  await store.del(familyKey(familyId));
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  const store = getStore();
  const families = await store.smembers(userFamiliesKey(userId));
  for (const famId of families) {
    await revokeTokenFamily(famId);
  }
  await store.del(userFamiliesKey(userId));
}

export function sanitizeUser(user: IUser) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    avatar: user.avatar,
    assignedProjects: user.assignedProjects.map((id) => id.toString()),
  };
}

export async function registerUser(input: { name: string; email: string; password: string }) {
  const existing = await User.findOne({ email: input.email.toLowerCase() }).lean();
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  // First user in workspace becomes global ADMIN; subsequent users default to MEMBER
  const userCount = await User.countDocuments();
  const role = userCount === 0 ? 'ADMIN' : 'MEMBER';
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role,
    isActive: true,
    avatar: null,
    assignedProjects: [],
  });

  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user._id.toString());

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'This account has been deactivated.');
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user._id.toString());

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

export async function rotateRefreshToken(rawToken?: string) {
  if (!rawToken) {
    throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token cookie is missing.');
  }

  const tokenHash = hashToken(rawToken);
  const store = getStore();
  const rawRecord = await store.get(refreshKey(tokenHash));

  if (!rawRecord) {
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token is invalid or expired.');
  }

  const record = JSON.parse(rawRecord) as StoredRefreshToken;
  if (Date.now() > record.expiresAt) {
    await revokeTokenFamily(record.familyId);
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
  }

  if (record.used) {
    // Reuse detected! Immediately revoke the entire token family
    await revokeTokenFamily(record.familyId);
    throw new AppError(
      401,
      'TOKEN_REUSE_DETECTED',
      'Refresh token reuse detected. Session has been revoked for security.'
    );
  }

  const user = await User.findById(record.userId);
  if (!user || !user.isActive) {
    await revokeTokenFamily(record.familyId);
    throw new AppError(401, 'UNAUTHENTICATED', 'User account is unavailable.');
  }

  // Mark old token as used while preserving it until TTL so future reuse is caught
  const remainingTtl = Math.max(1, Math.floor((record.expiresAt - Date.now()) / 1000));
  record.used = true;
  await store.set(refreshKey(tokenHash), JSON.stringify(record), remainingTtl);

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = await issueRefreshToken(user._id.toString(), record.familyId);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: sanitizeUser(user),
  };
}

export async function logoutSession(rawToken?: string) {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  const rawRecord = await getStore().get(refreshKey(tokenHash));
  if (rawRecord) {
    const record = JSON.parse(rawRecord) as StoredRefreshToken;
    await revokeTokenFamily(record.familyId);
  }
}

export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError(401, 'UNAUTHENTICATED', 'User not found or deactivated.');
  }
  return sanitizeUser(user);
}
