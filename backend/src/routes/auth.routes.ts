import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuthSource, ClaimStatus, Prisma, ReportStatus, ReportType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { redis, REDIS_KEYS } from '../lib/redis';
import {
  exchangeAuthorizationCode,
  generatePkceTransaction,
  getSsoConfig,
  SsoError,
  timingSafeMatch,
  verifyBackchannelLogoutJwt,
  verifyHandoffJwt,
  verifyWidgetJwt,
} from '../lib/mysuka-sso';
import {
  ABSOLUTE_LIFETIME_SEC,
  createLocalSession,
  IDLE_TIMEOUT_SEC,
  IDLE_WARNING_SEC,
  LocalSession,
  revokeSessionBySid,
  revokeSsoSessionsBySub,
  SESSION_COOKIE_PATH,
} from '../lib/session';
import { authenticate, AuthRequest, rateLimit, resolveSession } from '../middlewares/auth.middleware';

const router = Router();
const TX_COOKIE = process.env.SSO_TX_COOKIE_NAME || 'skt_sso_tx';
const SID_COOKIE = process.env.SESSION_COOKIE_NAME || 'skt_sid';

export function sanitizeInternalReturnTo(raw: unknown): string {
  const fallback = process.env.MYSUKA_DASHBOARD_URL || '/sukaketemu/dashboard';
  if (typeof raw !== 'string') return fallback;
  if (
    raw.startsWith('/sukaketemu/') &&
    !raw.startsWith('//') &&
    !raw.includes('://') &&
    !raw.includes('\\') &&
    !/[\u0000-\u001f]/.test(raw)
  ) {
    return raw;
  }
  return fallback;
}

// 1. Memulai alur Authorization Code + PKCE (S256) — dipasang di /sukaketemu/sso-start & /api/auth/sso/login
export async function ssoLoginHandler(req: Request, res: Response) {
  const { state, codeVerifier, codeChallenge, txBinding } = generatePkceTransaction();
  const returnTo = sanitizeInternalReturnTo(req.query.return_to ?? req.query.next);

  await redis.set(
    REDIS_KEYS.ssoTx(state),
    { codeVerifier, txBinding, returnTo },
    { ex: 300 } // Transaksi PKCE valid 5 menit
  );

  res.cookie(TX_COOKIE, txBinding, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || process.env.VERCEL === '1',
    sameSite: 'lax',
    path: SESSION_COOKIE_PATH,
    maxAge: 300 * 1000,
  });

  const { issuer, clientId, callbackUrl } = getSsoConfig();
  const launchUrl = new URL('/api/sso/launch', issuer);
  launchUrl.searchParams.set('app', clientId);
  launchUrl.searchParams.set('state', state);
  launchUrl.searchParams.set('code_challenge', codeChallenge);
  launchUrl.searchParams.set('code_challenge_method', 'S256');
  launchUrl.searchParams.set('redirect_uri', callbackUrl);

  return res.redirect(launchUrl.toString());
}

router.get(
  '/sso/login',
  rateLimit({ bucket: 'sso_login', max: 30, windowSec: 60 }),
  ssoLoginHandler
);

// 2. Callback Handler: pasang di /sukaketemu/sso-callback
export async function ssoCallbackHandler(req: Request, res: Response) {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const txCookie = req.cookies?.[TX_COOKIE];

    if (!code || !state || !txCookie) {
      return res.redirect('/sukaketemu/auth-error?reason=missing_token');
    }

    // Ambil dan langsung hapus transaksi state (sekali pakai)
    const txKey = REDIS_KEYS.ssoTx(state);
    const tx = await redis.get<{
      codeVerifier: string;
      txBinding: string;
      returnTo: string;
    }>(txKey);
    await redis.del(txKey);
    res.clearCookie(TX_COOKIE, { path: SESSION_COOKIE_PATH });

    if (!tx || !timingSafeMatch(tx.txBinding, txCookie)) {
      return res.redirect('/sukaketemu/auth-error?reason=invalid_token');
    }

    // Tukar code server-to-server & verifikasi Handoff JWT RS256
    const handoffJwt = await exchangeAuthorizationCode(code, tx.codeVerifier);
    const claims = await verifyHandoffJwt(handoffJwt);

    // JIT Provisioning dalam transaksi DB berbasis `sub` (tahan login bersamaan)
    const user = await prisma.$transaction(async (db) => {
      const existingBySub = await db.user.findUnique({
        where: { mysukaUserId: claims.sub },
      });

      if (existingBySub) {
        return db.user.update({
          where: { id: existingBySub.id },
          data: {
            name: claims.profile.name,
            email: claims.profile.email,
            nimNip: claims.profile.nim_nip ?? existingBySub.nimNip,
            photoUrl: claims.profile.photo_url ?? existingBySub.photoUrl,
          },
        });
      }

      // Cegah auto-link liar jika email sudah dipakai akun lokal tanpa rekonsiliasi admin
      const emailConflict = await db.user.findUnique({
        where: { email: claims.profile.email },
      });
      if (emailConflict) {
        throw new SsoError(
          403,
          'access_denied',
          'Akun memerlukan rekonsiliasi admin sebelum ditautkan.'
        );
      }

      try {
        return await db.user.create({
          data: {
            mysukaUserId: claims.sub,
            authSource: AuthSource.mysuka,
            name: claims.profile.name,
            email: claims.profile.email,
            nimNip: claims.profile.nim_nip ?? null,
            photoUrl: claims.profile.photo_url ?? null,
            role: Role.USER, // Default role lokal pengguna utama My-SUKA
          },
        });
      } catch (createErr) {
        // Tangani race condition saat callback bersamaan untuk `sub` yang sama
        if (
          createErr instanceof Prisma.PrismaClientKnownRequestError &&
          createErr.code === 'P2002'
        ) {
          const racedUser = await db.user.findUnique({
            where: { mysukaUserId: claims.sub },
          });
          if (racedUser) return racedUser;
        }
        throw createErr;
      }
    });

    if (!user.isActive) {
      return res.redirect('/sukaketemu/auth-error?reason=unauthorized');
    }

    // Buat sesi lokal server-side (authSource ditetapkan mutlak oleh backend)
    await createLocalSession(res, {
      userId: user.id,
      mysukaUserId: user.mysukaUserId,
      idpSid: claims.sid ?? null,
      role: user.role,
      authSource: AuthSource.mysuka,
    });

    // Redirect ke URL bersih (menghapus query ?code&state dari browser)
    return res.redirect(tx.returnTo);
  } catch (err) {
    if (err instanceof SsoError) {
      const reason =
        err.errorCode === 'access_denied' ? 'unauthorized' : 'invalid_token';
      return res.redirect(`/sukaketemu/auth-error?reason=${reason}`);
    }
    return res.redirect('/sukaketemu/auth-error?reason=sso_failed');
  }
}

// 3. Back-Channel Logout (Server-to-Server dari My-SUKA)
export async function backchannelLogoutHandler(req: Request, res: Response) {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const logoutToken = req.body?.logout_token || req.body?.token || bearerToken;

    if (!logoutToken || typeof logoutToken !== 'string') {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'Logout token tidak ditemukan.',
      });
    }

    const claims = await verifyBackchannelLogoutJwt(logoutToken);

    // Proses idempotent: cek jti agar event berulang tetap mengembalikan 200 OK
    const logoutJtiTtl = Math.max(claims.exp - Math.floor(Date.now() / 1000), 60);
    const isNewEvent = await redis.set(REDIS_KEYS.ssoJti(`logout:${claims.jti}`), '1', {
      nx: true,
      ex: logoutJtiTtl,
    });

    if (isNewEvent) {
      await revokeSsoSessionsBySub(claims.sub, claims.sid);
    }

    return res.status(200).json({ status: 'ok' });
  } catch {
    return res.status(400).json({
      error: 'invalid_grant',
      error_description: 'Logout token tidak valid.',
    });
  }
}

router.post(
  '/backchannel-logout',
  rateLimit({ bucket: 'backchannel_logout', max: 60, windowSec: 60 }),
  backchannelLogoutHandler
);

// 3b. Widget Summary untuk Portal My-SUKA (Bearer Widget JWT atau sesi lokal aktif)
export async function widgetSummaryHandler(req: AuthRequest, res: Response) {
  let localUserId: string | null = null;

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const claims = await verifyWidgetJwt(token);
      const user = await prisma.user.findUnique({
        where: { mysukaUserId: claims.sub },
        select: { id: true, isActive: true },
      });
      if (user && !user.isActive) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Akun pengguna tidak aktif.',
        });
      }
      localUserId = user?.id ?? null;
    } catch (err) {
      const status = err instanceof SsoError ? (err.statusCode === 403 ? 403 : 401) : 401;
      return res.status(status).json({
        error: status === 403 ? 'access_denied' : 'invalid_grant',
        message: 'Widget token tidak valid.',
      });
    }
  } else {
    const session = await resolveSession(req, res);
    if (!session) {
      return res.status(401).json({
        error: 'invalid_client',
        message: 'Autentikasi widget diperlukan.',
      });
    }
    localUserId = session.userId;
  }

  const [openFoundCount, openLostCount, myActiveReportsCount, myActiveClaimsCount] =
    await Promise.all([
      prisma.report.count({
        where: { type: ReportType.FOUND, status: { not: ReportStatus.SELESAI } },
      }),
      prisma.report.count({
        where: { type: ReportType.LOST, status: { not: ReportStatus.SELESAI } },
      }),
      localUserId
        ? prisma.report.count({
            where: { userId: localUserId, status: { not: ReportStatus.SELESAI } },
          })
        : Promise.resolve(0),
      localUserId
        ? prisma.claim.count({
            where: {
              claimantId: localUserId,
              status: { in: [ClaimStatus.PENDING, ClaimStatus.VERIFIED] },
            },
          })
        : Promise.resolve(0),
    ]);

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    service: 'sukaketemu',
    authenticated: true,
    summary: {
      openFoundCount,
      openLostCount,
      myActiveReportsCount,
      myActiveClaimsCount,
    },
    generatedAt: new Date().toISOString(),
  });
}

// 4. Autentikasi Lokal khusus akun operasional (SATPAM & ADMIN)
const localLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post(
  '/local-login',
  rateLimit({ bucket: 'local_login', max: 15, windowSec: 900, failClosed: true }),
  async (req: Request, res: Response) => {
    try {
      const { email, password } = localLoginSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email } });

      // Tolak jika bukan akun operasional lokal atau passwordHash kosong (akun SSO)
      if (
        !user ||
        user.authSource !== AuthSource.local ||
        !user.passwordHash ||
        !user.isActive ||
        !(user.role === Role.SATPAM || user.role === Role.ADMIN)
      ) {
        return res.status(401).json({
          error: 'invalid_client',
          error_description: 'Kredensial operasional tidak valid.',
        });
      }

      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) {
        return res.status(401).json({
          error: 'invalid_client',
          error_description: 'Kredensial operasional tidak valid.',
        });
      }

      await createLocalSession(res, {
        userId: user.id,
        mysukaUserId: null,
        role: user.role,
        authSource: AuthSource.local,
      });

      return res.status(200).json({
        message: 'Login lokal berhasil',
        user: { id: user.id, name: user.name, role: user.role, authSource: 'local' },
      });
    } catch {
      return res.status(400).json({
        error: 'invalid_request',
        error_description: 'Format login tidak valid.',
      });
    }
  }
);

// 5. Local Logout — hanya mengakhiri sesi lokal (khusus auth_source=local)
router.post('/local-logout', authenticate, async (req: AuthRequest, res: Response) => {
  if (req.user?.authSource !== AuthSource.local) {
    return res.status(403).json({
      error: 'access_denied',
      error_description:
        'Sesi My-SUKA menggunakan tombol Kembali ke My-SUKA tanpa logout lokal.',
    });
  }

  const sid = req.cookies?.[SID_COOKIE];
  if (sid) {
    await revokeSessionBySid(sid);
  }
  res.clearCookie(SID_COOKIE, { path: SESSION_COOKIE_PATH });
  return res.status(200).json({ message: 'Sesi lokal berhasil diakhiri' });
});

// 6. Refresh Sesi (memperbarui lastActivityAt & ping My-SUKA)
router.post('/refresh', authenticate, (_req: AuthRequest, res: Response) => {
  return res.status(200).json({ authenticated: true });
});

// 7. Profil & Konteks Sesi untuk Dashboard Frontend
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  const [user, session] = await Promise.all([
    prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        mysukaUserId: true,
        name: true,
        nimNip: true,
        photoUrl: true,
        role: true,
        assignedRoomId: true,
        shiftLabel: true,
      },
    }),
    redis.get<LocalSession>(REDIS_KEYS.session(req.user!.sid)),
  ]);

  if (!user) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });

  const now = Math.floor(Date.now() / 1000);
  const remainingIdleSec =
    session && session.authSource === AuthSource.mysuka
      ? Math.max(0, IDLE_TIMEOUT_SEC - (now - session.lastActivityAt))
      : null;
  const remainingAbsoluteSec = session
    ? Math.max(0, ABSOLUTE_LIFETIME_SEC - (now - session.createdAt))
    : null;

  const issuer = process.env.MYSUKA_ISSUER || 'https://mysuka.web.id';
  return res.status(200).json({
    authenticated: true,
    user: {
      id: user.id,
      sub: user.mysukaUserId ?? user.id,
      name: user.name,
      nimNip: user.nimNip,
      photoUrl: user.photoUrl,
      role: user.role,
      assignedRoomId: user.assignedRoomId,
      shiftLabel: user.shiftLabel,
    },
    authSource: req.user!.authSource, // Frontend memakai ini untuk label tombol Kembali vs Logout
    portalDashboardUrl: `${issuer}/dashboard`,
    sessionPolicy: {
      idleTimeoutSec: IDLE_TIMEOUT_SEC,
      warningBeforeSec: IDLE_WARNING_SEC,
      absoluteLifetimeSec: ABSOLUTE_LIFETIME_SEC,
      remainingIdleSec,
      remainingAbsoluteSec,
    },
  });
});

export default router;
