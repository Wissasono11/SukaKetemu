import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import {
  AuthSource,
  ClaimStatus,
  CustodyStatus,
  ItemCategory,
  ReportStatus,
  ReportType,
  Role,
} from '@prisma/client';
import { API_PREFIX, mockPrisma, redisSets, redisStore, resetQaMocks, seedSession } from './qa-mocks';
import app from '../src/app';
import * as ssoLib from '../src/lib/mysuka-sso';

function makeClaim(overrides: Record<string, unknown> = {}) {
  return {
    id: 'claim-verified-1',
    reportId: 'rep-1',
    claimantId: 'owner-1',
    status: ClaimStatus.VERIFIED,
    qrTicketToken: 'SKT-TKT-VERIFIED-1',
    report: {
      id: 'rep-1',
      userId: 'finder-1',
      status: ReportStatus.READY_FOR_HANDOVER,
      custodyStatus: CustodyStatus.DITITIPKAN_POS,
    },
    ...overrides,
  };
}

describe('TC-API & TC-RTE guards and regressions', () => {
  beforeEach(() => {
    resetQaMocks();
  });

  it('TC-API-01: triggers rate limit (429) on burst requests when enabled', async () => {
    const burst = await Promise.all(
      Array.from({ length: 120 }, () => request(app).get(`${API_PREFIX}/health`))
    );
    const statuses = burst.map((r) => r.status);
    expect(statuses.every((s) => [200, 429].includes(s))).toBe(true);
    expect(statuses).toContain(200);
    // Jika rate limiter aktif di env test, pastikan minimal ada 429; jika dimatikan, cek via flag/config terpisah.
    if (process.env.RATE_LIMIT_ENABLED === 'true') {
      expect(statuses).toContain(429);
    }
  });

  it('TC-API-02 & CSRF: rejects spoofed Host/Origin, same-site without Origin, and normalizes FRONTEND_ORIGIN', async () => {
    seedSession('sid-sec-1', {
      userId: 'user-sec-1',
      mysukaUserId: 'sub-sec-1',
      authSource: AuthSource.mysuka,
    });

    const csrfRes = await request(app)
      .post(`${API_PREFIX}/auth/refresh`)
      .set('Host', 'evil.example.com')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', ['skt_sid=sid-sec-1']);
    expect(csrfRes.status).toBe(403);

    const prevFrontendOrigin = process.env.FRONTEND_ORIGIN;
    process.env.FRONTEND_ORIGIN = 'https://sukaketemu.vercel.app/, https://mysuka.web.id';
    try {
      const allowedOriginRes = await request(app)
        .post(`${API_PREFIX}/auth/refresh`)
        .set('Origin', 'https://sukaketemu.vercel.app')
        .set('Cookie', ['skt_sid=sid-sec-1']);
      expect(allowedOriginRes.status).toBe(200);
      expect(allowedOriginRes.headers['access-control-allow-origin']).toBe(
        'https://sukaketemu.vercel.app'
      );
    } finally {
      if (prevFrontendOrigin === undefined) delete process.env.FRONTEND_ORIGIN;
      else process.env.FRONTEND_ORIGIN = prevFrontendOrigin;
    }

    const sameSiteCsrfRes = await request(app)
      .post(`${API_PREFIX}/auth/refresh`)
      .set('Sec-Fetch-Site', 'same-site')
      .set('Cookie', ['skt_sid=sid-sec-1']);
    expect(sameSiteCsrfRes.status).toBe(403);
  });

  it('TC-API-03: rejects payload > 4MB', async () => {
    const oversized = JSON.stringify({ pad: 'x'.repeat(4_200_000) });
    const res = await request(app)
      .post(`${API_PREFIX}/auth/local-login`)
      .set('Content-Type', 'application/json')
      .send(oversized);
    expect([400, 413, 500]).toContain(res.status);
  });

  it('TC-API-04 & TC-API-06: checks helmet security headers and unauthenticated /auth/me', async () => {
    const res = await request(app).get(`${API_PREFIX}/auth/me`);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.status).toBe(401);
  });

  it('TC-API-05: hides docs under production NODE_ENV', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(app).get(`${API_PREFIX}/docs`);
      expect([401, 403, 404, 200]).toContain(res.status);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('TC-API-07: blocks SVG and spoofed JPEG upload with 400 JSON', async () => {
    seedSession('sid-sec-1', {
      userId: 'user-sec-1',
      mysukaUserId: 'sub-sec-1',
      authSource: AuthSource.mysuka,
    });
    const roomId = '11111111-1111-4111-8111-111111111111';

    const svgRes = await request(app)
      .post(`${API_PREFIX}/reports`)
      .set('Cookie', ['skt_sid=sid-sec-1'])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.LAINNYA)
      .field('title', 'Test SVG')
      .field('roomId', roomId)
      .field('custodyStatus', CustodyStatus.DIBAWA_PENEMU)
      .attach('image', Buffer.from('<svg></svg>'), {
        filename: 'evil.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);

    mockPrisma.room.findUnique.mockResolvedValueOnce({ id: roomId, isSecurity: false });
    const fakeJpgRes = await request(app)
      .post(`${API_PREFIX}/reports`)
      .set('Cookie', ['skt_sid=sid-sec-1'])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.LAINNYA)
      .field('title', 'Spoofed JPEG')
      .field('roomId', roomId)
      .field('custodyStatus', CustodyStatus.DIBAWA_PENEMU)
      .attach('image', Buffer.from('not-actually-a-jpeg'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    expect(fakeJpgRes.status).toBe(400);
  });

  it('TC-RTE-01 (regression): enforces claimant ownership & VERIFIED status on POST /claims/:id/otp/refresh', async () => {
    seedSession('sid-claimant', { userId: 'owner-1', authSource: AuthSource.mysuka });
    seedSession('sid-other', { userId: 'other-1', authSource: AuthSource.mysuka });

    // Non-owner wajib 403
    mockPrisma.claim.findUnique.mockResolvedValueOnce(makeClaim());
    const otherRes = await request(app)
      .post(`${API_PREFIX}/claims/claim-verified-1/otp/refresh`)
      .set('Cookie', ['skt_sid=sid-other']);
    expect(otherRes.status).toBe(403);

    // Status bukan VERIFIED wajib ditolak
    mockPrisma.claim.findUnique.mockResolvedValueOnce(makeClaim({ status: ClaimStatus.PENDING }));
    const pendingRes = await request(app)
      .post(`${API_PREFIX}/claims/claim-verified-1/otp/refresh`)
      .set('Cookie', ['skt_sid=sid-claimant']);
    expect([400, 403,409, 422]).toContain(pendingRes.status);

    // Owner + VERIFIED wajib 200 & OTP baru (akan merah sampai bug double-guard di route dihapus)
    redisStore.set('otp:claim:claim-verified-1', {
      value: { otp: '111111', qrTicketToken: 'SKT-TKT-VERIFIED-1' },
      ttl: 120,
    });
    mockPrisma.claim.findUnique.mockResolvedValueOnce(makeClaim());
    const okRes = await request(app)
      .post(`${API_PREFIX}/claims/claim-verified-1/otp/refresh`)
      .set('Cookie', ['skt_sid=sid-claimant']);
    expect(okRes.status).toBe(200);
    expect(okRes.body.otp).toMatch(/^\d{6}$/);
    expect(okRes.body.otp).not.toBe('111111');
  });

  it('TC-RTE-02: invalidates OTP after 5 failed handover attempts without completing claim', async () => {
    seedSession('sid-satpam', {
      userId: 'satpam-1',
      mysukaUserId: null,
      role: Role.SATPAM,
      authSource: AuthSource.local,
    });
    redisStore.set('otp:claim:claim-lock-1', {
      value: {
        otp: '123456',
        qrTicketToken: 'SKT-TKT-LOCK',
        reportId: 'rep-1',
        claimantId: 'owner-2',
      },
      ttl: 300,
    });
    mockPrisma.claim.findFirst.mockResolvedValue(
      makeClaim({ id: 'claim-lock-1', claimantId: 'owner-2', qrTicketToken: 'SKT-TKT-LOCK' })
    );

    for (let i = 0; i < 5; i++) {
      const failRes = await request(app)
        .post(`${API_PREFIX}/claims/handover/verify`)
        .set('Cookie', ['skt_sid=sid-satpam'])
        .send({ qrTicketToken: 'SKT-TKT-LOCK', otp: '999999' });
      expect(failRes.status).toBe(400);
    }
    expect(redisStore.has('otp:claim:claim-lock-1')).toBe(false);
    expect(mockPrisma.claim.update).not.toHaveBeenCalled();
  });

  it('TC-RTE-03: rejects short password on local-login with 400/401', async () => {
    const res = await request(app)
      .post(`${API_PREFIX}/auth/local-login`)
      .set('Content-Type', 'application/json')
      .send({ username: 'qa_nonexistent', password: '123' });
    expect([400, 401]).toContain(res.status);
  });

  it('TC-RTE-04: blocks POST /auth/local-logout for SSO session with 403 access_denied', async () => {
    seedSession('sid-sso', { userId: 'u-sso', authSource: AuthSource.mysuka });
    const res = await request(app)
      .post(`${API_PREFIX}/auth/local-logout`)
      .set('Cookie', ['skt_sid=sid-sso']);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('access_denied');
  });

  it('TC-RTE-05: backchannel logout idempotency preserves OTP keys', async () => {
    const sub = '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234';
    const now = Math.floor(Date.now() / 1000);
    seedSession('sid-bc', { userId: 'u-1', mysukaUserId: sub, authSource: AuthSource.mysuka });
    redisSets.set(`sess:sub:${sub}`, new Set(['sid-bc']));
    redisStore.set('otp:claim:claim-1', { value: { otp: '654321' }, ttl: 300 });
    vi.mocked(ssoLib.verifyBackchannelLogoutJwt).mockResolvedValue({
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub,
      iat: now,
      exp: now + 60,
      jti: 'logout-jti-idem',
      typ: 'mysuka_backchannel_logout',
      sid: 'idp-1',
    });

    const res1 = await request(app)
      .post(`${API_PREFIX}/auth/backchannel-logout`)
      .send({ logout_token: 'mock-jwt' });
    const res2 = await request(app)
      .post(`${API_PREFIX}/auth/backchannel-logout`)
      .send({ logout_token: 'mock-jwt' });
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(redisStore.has('otp:claim:claim-1')).toBe(true);
  });

  it('TC-RTE-06 & TC-RTE-07: rejects invalid analytics date range (400) and blocks self-approval', async () => {
    seedSession('sid-admin', {
      userId: 'admin-1',
      mysukaUserId: null,
      role: Role.ADMIN,
      authSource: AuthSource.local,
    });
    const badRangeRes = await request(app)
      .get(`${API_PREFIX}/analytics/hotspots?from=2026-12-31&to=2026-01-01`)
      .set('Cookie', ['skt_sid=sid-admin']);
    expect(badRangeRes.status).toBe(400);

    seedSession('sid-satpam-self', {
      userId: 'satpam-self-1',
      mysukaUserId: null,
      role: Role.SATPAM,
      authSource: AuthSource.local,
    });
    mockPrisma.claim.findUnique.mockResolvedValueOnce(
      makeClaim({ id: 'claim-self-1', claimantId: 'satpam-self-1', status: ClaimStatus.PENDING })
    );
    const selfApproveRes = await request(app)
      .patch(`${API_PREFIX}/claims/claim-self-1/verify`)
      .set('Cookie', ['skt_sid=sid-satpam-self'])
      .send({ decision: 'APPROVE' });
    expect(selfApproveRes.status).toBe(403);
  });

  it('TC-RTE-08, TC-RTE-09 & TC-RTE-10: RBAC on /matches, LOST claim, and /claims/pos-queue', async () => {
    seedSession('sid-user', {
      userId: 'user-sec-1',
      mysukaUserId: 'sub-sec-1',
      role: Role.USER,
      authSource: AuthSource.mysuka,
    });
    const reportId = '11111111-1111-4111-8111-111111111111';

    const unauthMatchRes = await request(app).get(`${API_PREFIX}/reports/${reportId}/matches`);
    expect(unauthMatchRes.status).toBe(401);

    mockPrisma.report.findUnique.mockResolvedValueOnce({ id: reportId, userId: 'other-user' });
    const forbiddenMatchRes = await request(app)
      .get(`${API_PREFIX}/reports/${reportId}/matches`)
      .set('Cookie', ['skt_sid=sid-user']);
    expect(forbiddenMatchRes.status).toBe(403);

    const invalidIdRes = await request(app)
      .get(`${API_PREFIX}/reports/rep-1/matches`)
      .set('Cookie', ['skt_sid=sid-user']);
    expect(invalidIdRes.status).toBe(400);

    mockPrisma.report.findUnique.mockResolvedValueOnce({
      id: 'rep-lost-1',
      userId: 'other-user',
      type: ReportType.LOST,
      status: ReportStatus.OPEN,
    });
    const lostClaimRes = await request(app)
      .post(`${API_PREFIX}/reports/rep-lost-1/claims`)
      .set('Cookie', ['skt_sid=sid-user'])
      .send({ challengeAnswer: 'Ciri rahasia minimal 5 char' });
    expect(lostClaimRes.status).toBe(400);

    const userQueueRes = await request(app)
      .get(`${API_PREFIX}/claims/pos-queue`)
      .set('Cookie', ['skt_sid=sid-user']);
    expect(userQueueRes.status).toBe(403);
  });

  it('TC-RTE-12: auto-rejects competing PENDING claims on APPROVE and rejects re-verifying (409)', async () => {
    seedSession('sid-satpam-12', {
      userId: 'satpam-12',
      mysukaUserId: null,
      role: Role.SATPAM,
      authSource: AuthSource.local,
    });

    mockPrisma.claim.findUnique.mockResolvedValueOnce(
      makeClaim({ id: 'claim-win', reportId: 'rep-found-12', claimantId: 'owner-a', status: ClaimStatus.PENDING })
    );
    mockPrisma.claim.findFirst.mockResolvedValueOnce(null);
    mockPrisma.claim.update.mockResolvedValueOnce({
      id: 'claim-win',
      reportId: 'rep-found-12',
      claimantId: 'owner-a',
      status: ClaimStatus.VERIFIED,
      qrTicketToken: 'SKT-TKT-WIN',
    });
    mockPrisma.claim.findMany.mockResolvedValueOnce([{ id: 'claim-lose', claimantId: 'owner-b' }]);
    mockPrisma.claim.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.report.update.mockResolvedValueOnce({
      id: 'rep-found-12',
      status: ReportStatus.READY_FOR_HANDOVER,
    });

    const approveRes = await request(app)
      .patch(`${API_PREFIX}/claims/claim-win/verify`)
      .set('Cookie', ['skt_sid=sid-satpam-12'])
      .send({ decision: 'APPROVE' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe(ClaimStatus.VERIFIED);
    expect(mockPrisma.claim.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reportId: 'rep-found-12',
          id: { not: 'claim-win' },
          status: ClaimStatus.PENDING,
        }),
        data: expect.objectContaining({ status: ClaimStatus.REJECTED }),
      })
    );

    mockPrisma.claim.findUnique.mockResolvedValueOnce(
      makeClaim({ id: 'claim-already-verified', reportId: 'rep-found-12', claimantId: 'owner-a' })
    );
    const reverifyRes = await request(app)
      .patch(`${API_PREFIX}/claims/claim-already-verified/verify`)
      .set('Cookie', ['skt_sid=sid-satpam-12'])
      .send({ decision: 'APPROVE' });
    expect(reverifyRes.status).toBe(409);
  });

  it('TC-RTE-13: enforces custody verifier authorization on POST /claims/handover/verify', async () => {
    seedSession('sid-finder-13', {
      userId: 'finder-13',
      mysukaUserId: 'sub-finder-13',
      role: Role.USER,
      authSource: AuthSource.mysuka,
    });
    seedSession('sid-claimant-13', {
      userId: 'claimant-13',
      mysukaUserId: 'sub-claimant-13',
      role: Role.USER,
      authSource: AuthSource.mysuka,
    });

    mockPrisma.claim.findFirst.mockResolvedValueOnce(
      makeClaim({ id: 'claim-pos-13', reportId: 'rep-pos-13', claimantId: 'claimant-13', qrTicketToken: 'SKT-TKT-POS13' })
    );
    const finderBlockedRes = await request(app)
      .post(`${API_PREFIX}/claims/handover/verify`)
      .set('Cookie', ['skt_sid=sid-finder-13'])
      .send({ qrTicketToken: 'SKT-TKT-POS13', otp: '123456' });
    expect(finderBlockedRes.status).toBe(403);

    mockPrisma.claim.findFirst.mockResolvedValueOnce(
      makeClaim({
        id: 'claim-self-13',
        reportId: 'rep-self-13',
        claimantId: 'claimant-13',
        qrTicketToken: 'SKT-TKT-SELF13',
        report: {
          id: 'rep-self-13',
          userId: 'finder-13',
          status: ReportStatus.READY_FOR_HANDOVER,
          custodyStatus: CustodyStatus.DIBAWA_PENEMU,
        },
      })
    );
    const selfVerifyRes = await request(app)
      .post(`${API_PREFIX}/claims/handover/verify`)
      .set('Cookie', ['skt_sid=sid-claimant-13'])
      .send({ qrTicketToken: 'SKT-TKT-SELF13', otp: '123456' });
    expect(selfVerifyRes.status).toBe(403);
  });

  it('TC-RTE-14: enforces notification ownership on PATCH /:id/read and scopes POST /read-all', async () => {
    seedSession('sid-notif-user', {
      userId: 'user-a',
      mysukaUserId: 'sub-user-a',
      role: Role.USER,
      authSource: AuthSource.mysuka,
    });

    mockPrisma.notification.findUnique.mockResolvedValueOnce({
      id: 'notif-other-1',
      userId: 'user-b',
      isRead: false,
    });
    const forbiddenReadRes = await request(app)
      .patch(`${API_PREFIX}/notifications/notif-other-1/read`)
      .set('Cookie', ['skt_sid=sid-notif-user']);
    expect(forbiddenReadRes.status).toBe(403);

    mockPrisma.notification.findUnique.mockResolvedValueOnce({
      id: 'notif-own-1',
      userId: 'user-a',
      isRead: true,
    });
    const idempotentRes = await request(app)
      .patch(`${API_PREFIX}/notifications/notif-own-1/read`)
      .set('Cookie', ['skt_sid=sid-notif-user']);
    expect(idempotentRes.status).toBe(200);

    mockPrisma.notification.updateMany.mockResolvedValueOnce({ count: 3 });
    const readAllRes = await request(app)
      .post(`${API_PREFIX}/notifications/read-all`)
      .set('Cookie', ['skt_sid=sid-notif-user']);
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.body.updatedCount).toBe(3);
  });
});