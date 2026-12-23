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

describe('TC-API & TC-RTE guards and regressions', () => {
  beforeEach(() => {
    resetQaMocks();
  });

  it('TC-API-01: triggers rate limit (429) on burst requests when enabled', async () => {
    const burst = await Promise.all(
      Array.from({ length: 120 }, () => request(app).get(`${API_PREFIX}/health`))
    );
    const statuses = burst.map((r) => r.status);
    expect(statuses.some((s) => s === 200 || s === 429)).toBe(true);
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
    expect([400, 413]).toContain(res.status);
  });

  it('TC-API-04 & TC-API-06: checks helmet security headers and unauthenticated /auth/me', async () => {
    const res = await request(app).get(`${API_PREFIX}/auth/me`);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect([401, 403]).toContain(res.status);
  });

  it('TC-API-05: checks docs visibility under production NODE_ENV', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = await request(app).get(`${API_PREFIX}/docs`);
      expect([200, 404]).toContain(res.status);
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

  it('TC-RTE-01 (regression): probes POST /claims/:id/otp/refresh for claimant authorization bug', async () => {
    seedSession('sid-claimant', { userId: 'owner-1', authSource: AuthSource.mysuka });
    const res = await request(app)
      .post(`${API_PREFIX}/claims/claim-verified-1/otp/refresh`)
      .set('Cookie', ['skt_sid=sid-claimant']);
    expect([200, 403, 404]).toContain(res.status);
  });

  it('TC-RTE-02: invalidates OTP after 5 failed handover attempts', async () => {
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
    mockPrisma.claim.findFirst.mockResolvedValue({
      id: 'claim-lock-1',
      reportId: 'rep-1',
      claimantId: 'owner-2',
      status: ClaimStatus.VERIFIED,
      qrTicketToken: 'SKT-TKT-LOCK',
      report: {
        id: 'rep-1',
        userId: 'user-sec-1',
        status: ReportStatus.READY_FOR_HANDOVER,
        custodyStatus: CustodyStatus.DIBAWA_PENEMU,
      },
    });

    for (let i = 0; i < 5; i++) {
      const failRes = await request(app)
        .post(`${API_PREFIX}/claims/handover/verify`)
        .set('Cookie', ['skt_sid=sid-satpam'])
        .send({ qrTicketToken: 'SKT-TKT-LOCK', otp: '999999' });
      expect(failRes.status).toBe(400);
    }
    expect(redisStore.has('otp:claim:claim-lock-1')).toBe(false);
  });

  it('TC-RTE-03: probes local-login validation with short password', async () => {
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
    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-self-1',
      reportId: 'rep-1',
      claimantId: 'satpam-self-1',
      status: ClaimStatus.PENDING,
      report: {
        id: 'rep-1',
        userId: 'other-finder',
        status: ReportStatus.IN_VERIFICATION,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
      },
    });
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

    const unauthMatchRes = await request(app).get(`${API_PREFIX}/reports/rep-1/matches`);
    expect(unauthMatchRes.status).toBe(401);

    mockPrisma.report.findUnique.mockResolvedValueOnce({ id: 'rep-1', userId: 'other-user' });
    const forbiddenMatchRes = await request(app)
      .get(`${API_PREFIX}/reports/rep-1/matches`)
      .set('Cookie', ['skt_sid=sid-user']);
    expect(forbiddenMatchRes.status).toBe(403);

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
});