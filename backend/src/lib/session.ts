import crypto from 'crypto';
import { Response } from 'express';
import { AuthSource, Role } from '@prisma/client';
import { redis, REDIS_KEYS } from './redis';

export const IDLE_TIMEOUT_SEC = 30 * 60;       // 30 menit (kebijakan awal kontrak)
export const IDLE_WARNING_SEC = 2 * 60;        // Peringatan 2 menit sebelum berakhir
export const ABSOLUTE_LIFETIME_SEC = 8 * 3600; // 8 jam sejak login
export const SESSION_COOKIE_PATH = '/sukaketemu';

export interface LocalSession {
  sid: string;
  userId: string;
  mysukaUserId: string | null;
  idpSid?: string | null;
  role: Role;
  authSource: AuthSource; // Ditetapkan mutlak oleh backend ('mysuka' | 'local')
  createdAt: number;      // Unix seconds (untuk cek absolute lifetime 8 jam)
  lastActivityAt: number; // Unix seconds (untuk cek idle timeout 30 menit)
  lastIdpCheckAt: number; // Unix seconds (untuk cek validasi pusat 1-5 menit)
}

export async function createLocalSession(
  res: Response,
  params: {
    userId: string;
    mysukaUserId: string | null;
    idpSid?: string | null;
    role: Role;
    authSource: AuthSource;
  }
): Promise<LocalSession> {
  const sid = crypto.randomBytes(32).toString('base64url');
  const now = Math.floor(Date.now() / 1000);

  const session: LocalSession = {
    sid,
    ...params,
    createdAt: now,
    lastActivityAt: now,
    lastIdpCheckAt: now,
  };

  await redis.set(REDIS_KEYS.session(sid), session, { ex: ABSOLUTE_LIFETIME_SEC });

  // Indeks sesi berdasarkan sub My-SUKA atau userId lokal agar bisa dicabut instan
  const indexKey =
    params.authSource === 'mysuka' && params.mysukaUserId
      ? params.mysukaUserId
      : params.authSource === 'local'
        ? `local:${params.userId}`
        : null;
  if (indexKey) {
    await redis.sadd(REDIS_KEYS.userSessions(indexKey), sid);
    await redis.expire(REDIS_KEYS.userSessions(indexKey), ABSOLUTE_LIFETIME_SEC);
  }

  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  res.cookie(process.env.SESSION_COOKIE_NAME || 'skt_sid', sid, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax', // Tanpa Domain agar cookie host-only saat proxy / satu domain
    path: SESSION_COOKIE_PATH,
    maxAge: ABSOLUTE_LIFETIME_SEC * 1000,
  });

  return session;
}

export async function revokeSessionBySid(sid: string) {
  const session = await redis.get<LocalSession>(REDIS_KEYS.session(sid));
  if (session?.mysukaUserId) {
    await redis.srem(REDIS_KEYS.userSessions(session.mysukaUserId), sid);
  } else if (session?.authSource === 'local') {
    await redis.srem(REDIS_KEYS.userSessions(`local:${session.userId}`), sid);
  }
  await redis.del(REDIS_KEYS.session(sid));
}

/**
 * Mencabut seluruh sesi lokal aktif milik staf (saat dinonaktifkan, ganti role, atau reset password).
 */
export async function revokeLocalSessionsByUserId(userId: string) {
  const indexKey = `local:${userId}`;
  const sids = await redis.smembers<string[]>(REDIS_KEYS.userSessions(indexKey));
  if (!sids || sids.length === 0) return;

  await Promise.all(sids.map((sid) => redis.del(REDIS_KEYS.session(sid))));
  await redis.del(REDIS_KEYS.userSessions(indexKey));
}

/**
 * Mencabut seluruh sesi SSO milik `sub` (atau hanya `idpSid` tertentu jika tersedia)
 * Tanpa menyentuh key OTP atau sesi lokal.
 */
export async function revokeSsoSessionsBySub(mysukaUserId: string, idpSid?: string) {
  const sids = await redis.smembers<string[]>(REDIS_KEYS.userSessions(mysukaUserId));
  if (!sids || sids.length === 0) return;

  for (const sid of sids) {
    const session = await redis.get<LocalSession>(REDIS_KEYS.session(sid));
    if (!session) {
      await redis.srem(REDIS_KEYS.userSessions(mysukaUserId), sid);
      continue;
    }
    if (session.authSource !== 'mysuka') continue;
    if (idpSid && session.idpSid && session.idpSid !== idpSid) continue;

    await redis.del(REDIS_KEYS.session(sid));
    await redis.srem(REDIS_KEYS.userSessions(mysukaUserId), sid);
  }
}

export function isSessionExpired(session: LocalSession): boolean {
  const now = Math.floor(Date.now() / 1000);
  if (now - session.createdAt > ABSOLUTE_LIFETIME_SEC) return true;
  if (session.authSource === 'mysuka' && now - session.lastActivityAt > IDLE_TIMEOUT_SEC) {
    return true;
  }
  return false;
}
