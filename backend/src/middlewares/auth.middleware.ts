import { Request, Response, NextFunction } from 'express';
import { AuthSource, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { redis, REDIS_KEYS } from '../lib/redis';
import {
  ABSOLUTE_LIFETIME_SEC,
  isSessionExpired,
  LocalSession,
  revokeSessionBySid,
  SESSION_COOKIE_PATH,
} from '../lib/session';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: Role;
    authSource: AuthSource;
    sid: string;
  };
}

const SID_COOKIE = process.env.SESSION_COOKIE_NAME || 'skt_sid';
const IDP_CHECK_INTERVAL_SEC = Number(process.env.IDP_SESSION_CHECK_INTERVAL_SEC || 120);

function getSessionSyncUrl(explicit: string | undefined, path: string): string | null {
  if (explicit) return explicit;
  if (!process.env.MYSUKA_CLIENT_SECRET) return null;
  const issuer = (process.env.MYSUKA_ISSUER || 'https://mysuka.web.id').replace(/\/+$/, '');
  return `${issuer}${path}`;
}

async function checkCentralIdpSessionActive(session: LocalSession): Promise<boolean> {
  const statusUrl = getSessionSyncUrl(
    process.env.MYSUKA_SESSION_CHECK_URL || process.env.MYSUKA_SESSION_STATUS_URL,
    '/api/sso/session/check'
  );
  if (!statusUrl || session.authSource !== AuthSource.mysuka || !session.mysukaUserId) {
    return true;
  }

  try {
    const response = await fetch(statusUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      body: JSON.stringify({
        client_id: process.env.MYSUKA_CLIENT_ID || 'sukaketemu',
        client_secret: process.env.MYSUKA_CLIENT_SECRET,
        sub: session.mysukaUserId,
        sid: session.idpSid ?? undefined,
      }),
      signal: AbortSignal.timeout(3000),
    });

    if (response.status === 401 || response.status === 403 || response.status === 404) {
      return false;
    }
    if (!response.ok) {
      return true; // Toleransi gangguan jaringan sementara sampai interval berikutnya
    }
    const data = (await response.json()) as { active?: boolean };
    return data.active === true;
  } catch {
    return true;
  }
}

function notifyIdpActivity(session: LocalSession) {
  const activityUrl = getSessionSyncUrl(
    process.env.MYSUKA_SESSION_ACTIVITY_URL || process.env.MYSUKA_ACTIVITY_URL,
    '/api/sso/session/activity'
  );
  if (!activityUrl || session.authSource !== AuthSource.mysuka || !session.mysukaUserId) {
    return;
  }

  fetch(activityUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    body: JSON.stringify({
      client_id: process.env.MYSUKA_CLIENT_ID || 'sukaketemu',
      client_secret: process.env.MYSUKA_CLIENT_SECRET,
      sub: session.mysukaUserId,
      sid: session.idpSid ?? undefined,
    }),
    signal: AbortSignal.timeout(2000),
  }).catch(() => {});
}

export async function resolveSession(req: AuthRequest, res: Response): Promise<LocalSession | null> {
  const sid = req.cookies?.[SID_COOKIE];
  if (!sid) return null;

  const session = await redis.get<LocalSession>(REDIS_KEYS.session(sid));
  if (!session || isSessionExpired(session)) {
    await revokeSessionBySid(sid);
    res.clearCookie(SID_COOKIE, { path: SESSION_COOKIE_PATH });
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  let sessionChanged = false;

  // Validasi periodik (1-5 menit) status akun lokal & status sesi pusat My-SUKA (Kontrak §9.5)
  if (now - session.lastIdpCheckAt >= IDP_CHECK_INTERVAL_SEC) {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { isActive: true, role: true },
    });

    const idpActive = await checkCentralIdpSessionActive(session);
    if (!dbUser || !dbUser.isActive || !idpActive) {
      await revokeSessionBySid(sid);
      res.clearCookie(SID_COOKIE, { path: SESSION_COOKIE_PATH });
      return null;
    }

    session.role = dbUser.role;
    session.lastIdpCheckAt = now;
    sessionChanged = true;
  }

  // Perbarui lastActivityAt HANYA untuk interaksi bermakna (bukan polling/heartbeat)
  const isBackgroundPoll = req.headers['x-background-poll'] === 'true';
  if (!isBackgroundPoll) {
    const shouldPingIdp = now - session.lastActivityAt >= 30;
    session.lastActivityAt = now;
    sessionChanged = true;
    if (shouldPingIdp) {
      notifyIdpActivity(session);
    }
  }

  if (sessionChanged) {
    const remainingTtl = Math.max(60, ABSOLUTE_LIFETIME_SEC - (now - session.createdAt));
    await redis.set(REDIS_KEYS.session(sid), session, { ex: remainingTtl });
  }

  return session;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const session = await resolveSession(req, res);
  if (!session) {
    return res.status(401).json({
      error: 'invalid_client',
      message: 'Sesi tidak ditemukan, berakhir, atau telah dicabut.',
    });
  }

  req.user = {
    userId: session.userId,
    role: session.role,
    authSource: session.authSource,
    sid: session.sid,
  };
  next();
};

export const optionalAuthenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const session = await resolveSession(req, res);
    if (session) {
      req.user = {
        userId: session.userId,
        role: session.role,
        authSource: session.authSource,
        sid: session.sid,
      };
    }
  } catch {
    // Abaikan jika sesi opsional gagal dimuat
  }
  next();
};

export function authorizeRoles(...allowedRoles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'invalid_client',
        message: 'Autentikasi diperlukan.',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak memiliki izin untuk mengakses resource ini.',
      });
    }
    next();
  };
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function addOriginVariants(origins: Set<string>, rawValue?: string) {
  if (!rawValue) return;
  for (const part of rawValue.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Abaikan entri origin yang bukan URL valid
    }
  }
}

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  addOriginVariants(
    origins,
    process.env.FRONTEND_ORIGIN || 'https://mysuka.web.id,https://sukaketemu.vercel.app'
  );
  addOriginVariants(origins, process.env.ALLOWED_ORIGINS);
  addOriginVariants(origins, process.env.MYSUKA_ISSUER || 'https://mysuka.web.id');

  if (process.env.NODE_ENV !== 'production') {
    for (const port of ['5173', '5174', '4173']) {
      origins.add(`http://localhost:${port}`);
      origins.add(`https://localhost:${port}`);
    }
    origins.add('http://localhost:3001');
  }
  return origins;
}

const BACKCHANNEL_LOGOUT_PATHS = new Set([
  '/backchannel-logout',
  '/auth/backchannel-logout',
  '/api/backchannel-logout',
  '/api/auth/backchannel-logout',
  '/sukaketemu/api/backchannel-logout',
  '/sukaketemu/api/auth/backchannel-logout',
]);

export function csrfOriginCheck(req: Request, res: Response, next: NextFunction) {
  if (!MUTATING_METHODS.has(req.method)) return next();

  // Endpoint server-to-server (misal back-channel logout) tidak memakai cookie sesi browser
  const normalizedPath = req.path.replace(/\/+$/, '') || '/';
  if (BACKCHANNEL_LOGOUT_PATHS.has(normalizedPath)) return next();

  const secFetchSite = req.headers['sec-fetch-site'];
  if (secFetchSite === 'cross-site') {
    return res.status(403).json({
      error: 'access_denied',
      message: 'Permintaan lintas situs (CSRF) ditolak.',
    });
  }

  const originHeader = req.headers.origin || req.headers.referer;
  if (!originHeader) {
    const isProdEnv = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    const hasSessionCookie = Boolean(req.cookies?.[SID_COOKIE]);
    if (
      secFetchSite === 'same-site' ||
      (isProdEnv && hasSessionCookie && secFetchSite !== 'same-origin')
    ) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Header Origin/Referer wajib untuk permintaan sesi.',
      });
    }
    return next();
  }

  try {
    const reqOrigin = new URL(originHeader).origin;
    const allowedOrigins = getAllowedOrigins();

    if (!allowedOrigins.has(reqOrigin)) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Origin permintaan tidak diizinkan.',
      });
    }
  } catch {
    return res.status(403).json({
      error: 'access_denied',
      message: 'Header Origin/Referer tidak valid.',
    });
  }

  next();
}

export function rateLimit(options: {
  bucket: string;
  max: number;
  windowSec: number;
  failClosed?: boolean;
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = REDIS_KEYS.rateLimit(options.bucket, clientIp);

    try {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, options.windowSec);
      }
      if (count > options.max) {
        return res.status(429).json({
          error: 'rate_limited',
          error_description: 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.',
        });
      }
    } catch {
      const isProdEnv = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
      if (options.failClosed && isProdEnv) {
        return res.status(503).json({
          error: 'temporarily_unavailable',
          error_description: 'Layanan pembatasan permintaan sementara tidak tersedia.',
        });
      }
    }

    next();
  };
}