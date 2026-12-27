import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import {
  AuthSource,
  ClaimStatus,
  CustodyStatus,
  ItemCategory,
  ReportStatus,
  ReportType,
  Role,
  VectorStatus,
} from '@prisma/client';

const { redisStore, redisSets, mockPrisma } = vi.hoisted(() => ({
  redisStore: new Map<string, { value: unknown; ttl: number }>(),
  redisSets: new Map<string, Set<string>>(),
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(async () => []),
      update: vi.fn(),
      create: vi.fn(),
    },
    room: {
      findUnique: vi.fn(),
    },
    report: {
      findUnique: vi.fn(),
      findMany: vi.fn(async () => []),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(async () => []),
    },
    claim: {
      findFirst: vi.fn(),
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
    notification: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(),
      create: vi.fn(async () => ({})),
      update: vi.fn(),
      updateMany: vi.fn(async () => ({ count: 0 })),
      count: vi.fn(async () => 0),
    },
  },
}));

vi.mock('../src/lib/redis', () => ({
  REDIS_KEYS: {
    ssoTx: (state: string) => `sso:tx:${state}`,
    ssoJti: (jti: string) => `sso:jti:${jti}`,
    session: (sid: string) => `sess:data:${sid}`,
    userSessions: (sub: string) => `sess:sub:${sub}`,
    otp: (claimId: string) => `otp:claim:${claimId}`,
    otpFail: (claimId: string) => `otp:fail:${claimId}`,
    rateLimit: (bucket: string, key: string) => `rl:${bucket}:${key}`,
  },
  redis: {
    get: vi.fn(async (key: string) => redisStore.get(key)?.value ?? null),
    set: vi.fn(async (key: string, value: unknown, opts?: { nx?: boolean; ex?: number }) => {
      if (opts?.nx && redisStore.has(key)) return null;
      redisStore.set(key, { value, ttl: opts?.ex ?? 300 });
      return 'OK';
    }),
    del: vi.fn(async (key: string) => {
      redisStore.delete(key);
      return 1;
    }),
    ttl: vi.fn(async (key: string) => redisStore.get(key)?.ttl ?? -2),
    sadd: vi.fn(async (key: string, member: string) => {
      const set = redisSets.get(key) ?? new Set<string>();
      set.add(member);
      redisSets.set(key, set);
      return 1;
    }),
    srem: vi.fn(async (key: string, member: string) => {
      redisSets.get(key)?.delete(member);
      return 1;
    }),
    smembers: vi.fn(async (key: string) => Array.from(redisSets.get(key) ?? [])),
    expire: vi.fn(async () => 1),
    incr: vi.fn(async (key: string) => {
      const curr = Number(redisStore.get(key)?.value ?? 0) + 1;
      redisStore.set(key, { value: curr, ttl: 60 });
      return curr;
    }),
  },
}));

vi.mock('../src/lib/prisma', () => ({
  prisma: mockPrisma,
}));

vi.mock('../src/lib/mysuka-sso', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/mysuka-sso')>(
    '../src/lib/mysuka-sso'
  );
  return {
    ...actual,
    exchangeAuthorizationCode: vi.fn(),
    verifyHandoffJwt: vi.fn(),
    verifyWidgetJwt: vi.fn(),
    verifyBackchannelLogoutJwt: vi.fn(),
  };
});

vi.mock('../src/lib/storage', async () => {
  const actual = await vi.importActual<typeof import('../src/lib/storage')>(
    '../src/lib/storage'
  );
  return {
    ...actual,
    uploadToPublicBucket: vi.fn(async () => ({
      key: 'reports/pub.webp',
      url: 'https://supabase.test/public/reports/pub.webp',
    })),
    uploadToPrivateBucket: vi.fn(async () => ({
      key: 'originals/priv.webp',
      url: 'originals/priv.webp',
    })),
    getPrivateImageSignedUrl: vi.fn(async () => 'https://supabase.test/signed/priv.webp'),
    deleteUploadedImages: vi.fn(async () => undefined),
  };
});

vi.mock('../src/lib/ai-client', () => ({
  requestMultimodalEmbedding: vi.fn(async () => null),
}));

import app from '../src/app';
import * as ssoLib from '../src/lib/mysuka-sso';
import * as storageLib from '../src/lib/storage';

describe('SukaKetemu API integration tests', () => {
  beforeEach(() => {
    redisStore.clear();
    redisSets.clear();
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cb: (db: typeof mockPrisma) => unknown) =>
      cb(mockPrisma)
    );
  });

  it('serves /sukaketemu/api/health and /api/health', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([1]);

    const res1 = await request(app).get('/sukaketemu/api/health');
    const res2 = await request(app).get('/api/health');

    expect(res1.status).toBe(200);
    expect(res1.body.database).toBe('connected');
    expect(res2.status).toBe(200);
  });

  it('serves FastAPI-style Swagger UI at /docs and OpenAPI 3.0 spec at /openapi.json', async () => {
    const [docsRes, specRes] = await Promise.all([
      request(app).get('/sukaketemu/api/docs'),
      request(app).get('/sukaketemu/api/openapi.json'),
    ]);

    expect(docsRes.status).toBe(200);
    expect(docsRes.text).toContain('SwaggerUIBundle');
    expect(docsRes.headers['content-security-policy']).toContain('https://unpkg.com');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.0.3');
    expect(specRes.body.paths['/reports']).toBeDefined();
  });

  it('completes SSO callback, creates JIT user, sets HttpOnly cookie, and enforces Kembali ke My-SUKA', async () => {
    const sub = '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234';
    redisStore.set('sso:tx:state-123', {
      value: {
        codeVerifier: 'verifier-abc',
        txBinding: 'bind-xyz',
        returnTo: '/sukaketemu/dashboard',
      },
      ttl: 300,
    });

    vi.mocked(ssoLib.exchangeAuthorizationCode).mockResolvedValue('mock-handoff-jwt');
    vi.mocked(ssoLib.verifyHandoffJwt).mockResolvedValue({
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60,
      jti: 'jti-12345678',
      typ: 'mysuka_sso',
      service_id: 'sukaketemu',
      sid: 'idp-sid-1',
      profile: {
        email: 'rozin@student.uin-suka.ac.id',
        name: 'Rozin Gunagraha',
        role: 'MAHASISWA',
        status: 'active',
        nim_nip: '23106050084',
      },
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'user-local-1',
      mysukaUserId: sub,
      authSource: AuthSource.mysuka,
      name: 'Rozin Gunagraha',
      email: 'rozin@student.uin-suka.ac.id',
      role: Role.USER,
      isActive: true,
    });

    const cbRes = await request(app)
      .get('/sukaketemu/sso-callback?code=one-time-code&state=state-123')
      .set('Cookie', ['skt_sso_tx=bind-xyz']);

    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.location).toBe('/sukaketemu/dashboard');
    const cookies = cbRes.headers['set-cookie'] as unknown as string[];
    const sidCookie = cookies.find((c) => c.startsWith('skt_sid='));
    expect(sidCookie).toBeDefined();
    expect(sidCookie).toContain('HttpOnly');
    expect(sidCookie).toContain('SameSite=Lax');
    expect(sidCookie).not.toContain('Domain=');
    expect(sidCookie).toContain('Path=/sukaketemu');

    // Sesi SSO dilarang memanggil local-logout (wajib pakai Kembali ke My-SUKA)
    const sidValue = sidCookie!.split(';')[0];
    const logoutRes = await request(app)
      .post('/sukaketemu/api/auth/local-logout')
      .set('Cookie', [sidValue]);
    expect(logoutRes.status).toBe(403);
    expect(logoutRes.body.error).toBe('access_denied');
  });

  it('starts PKCE SSO flow at /sukaketemu/sso-start and serves widget summary and root backchannel-logout', async () => {
    const startRes = await request(app).get('/sukaketemu/sso-start?return_to=/sukaketemu/lapor');
    expect(startRes.status).toBe(302);
    const launchUrl = new URL(startRes.headers.location);
    expect(launchUrl.pathname).toBe('/api/sso/launch');
    expect(launchUrl.searchParams.get('app')).toBe('sukaketemu');
    expect(launchUrl.searchParams.get('code_challenge_method')).toBe('S256');
    expect(launchUrl.searchParams.get('redirect_uri')).toBeTruthy();

    const startCookies = startRes.headers['set-cookie'] as unknown as string[];
    const txCookie = startCookies.find((c) => c.startsWith('skt_sso_tx='));
    expect(txCookie).toBeDefined();
    expect(txCookie).toContain('HttpOnly');
    expect(txCookie).toContain('SameSite=Lax');
    expect(txCookie).not.toContain('Domain=');

    const unauthWidget = await request(app).get('/sukaketemu/api/widget/summary');
    expect(unauthWidget.status).toBe(401);

    const sub = '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234';
    vi.mocked(ssoLib.verifyWidgetJwt).mockResolvedValue({
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60,
      jti: 'widget-jti-1234',
      typ: 'mysuka_widget',
      service_id: 'sukaketemu',
      profile: {
        email: 'rozin@student.uin-suka.ac.id',
        name: 'Rozin Gunagraha',
        role: 'MAHASISWA',
        status: 'active',
      },
    });
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'u-widget-1', isActive: true });
    mockPrisma.report.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);
    mockPrisma.claim.count.mockResolvedValueOnce(3);

    const widgetRes = await request(app)
      .get('/sukaketemu/api/widget/summary')
      .set('Authorization', 'Bearer mock-widget-jwt');
    expect(widgetRes.status).toBe(200);
    expect(widgetRes.body.summary).toEqual({
      openFoundCount: 4,
      openLostCount: 2,
      myActiveReportsCount: 1,
      myActiveClaimsCount: 3,
    });

    const now = Math.floor(Date.now() / 1000);
    vi.mocked(ssoLib.verifyBackchannelLogoutJwt).mockResolvedValue({
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub,
      iat: now,
      exp: now + 60,
      jti: 'logout-root-jti-1234',
      typ: 'mysuka_backchannel_logout',
      sid: 'idp-root-1',
    });

    const rootLogoutRes = await request(app)
      .post('/sukaketemu/api/backchannel-logout')
      .send({ logout_token: 'mock-logout-jwt' });
    expect(rootLogoutRes.status).toBe(200);
    expect(rootLogoutRes.body.status).toBe('ok');
  });

  it('revokes SSO sessions idempotently on backchannel-logout without deleting OTP keys', async () => {
    const sub = '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234';
    const now = Math.floor(Date.now() / 1000);
    redisStore.set('sess:data:sid-1', {
      value: {
        sid: 'sid-1',
        userId: 'u-1',
        mysukaUserId: sub,
        idpSid: 'idp-1',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });
    redisSets.set(`sess:sub:${sub}`, new Set(['sid-1']));
    redisStore.set('otp:claim:claim-1', {
      value: { otp: '654321', qrTicketToken: 'SKT-TKT-1' },
      ttl: 300,
    });

    vi.mocked(ssoLib.verifyBackchannelLogoutJwt).mockResolvedValue({
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub,
      iat: now,
      exp: now + 60,
      jti: 'logout-jti-123456',
      typ: 'mysuka_backchannel_logout',
      sid: 'idp-1',
    });

    const res1 = await request(app)
      .post('/sukaketemu/api/auth/backchannel-logout')
      .send({ logout_token: 'mock-logout-jwt' });
    const res2 = await request(app)
      .post('/sukaketemu/api/auth/backchannel-logout')
      .send({ logout_token: 'mock-logout-jwt' });

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(redisStore.has('sess:data:sid-1')).toBe(false);
    expect(redisStore.has('otp:claim:claim-1')).toBe(true);
  });

  it('creates FOUND report with Sharp visual masking and PENDING_VECTOR fallback, and protects private image signed URL', async () => {
    const now = Math.floor(Date.now() / 1000);
    const finderSid = 'sid-finder';
    const strangerSid = 'sid-stranger';
    const roomId = '11111111-1111-4111-8111-111111111111';
    const posId = '22222222-2222-4222-8222-222222222222';

    redisStore.set(`sess:data:${finderSid}`, {
      value: {
        sid: finderSid,
        userId: 'finder-1',
        mysukaUserId: 'sub-finder',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });
    redisStore.set(`sess:data:${strangerSid}`, {
      value: {
        sid: strangerSid,
        userId: 'stranger-1',
        mysukaUserId: 'sub-stranger',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    mockPrisma.room.findUnique
      .mockResolvedValueOnce({ id: roomId, isSecurity: false })
      .mockResolvedValueOnce({ id: posId, isSecurity: true });

    mockPrisma.report.create.mockResolvedValue({
      id: 'rep-found-1',
      type: ReportType.FOUND,
      category: ItemCategory.DOKUMEN_KTM,
      title: 'KTM UIN Suka Informatika',
      custodyStatus: CustodyStatus.DITITIPKAN_POS,
      publicImgUrl: 'https://supabase.test/public/reports/pub.webp',
      privateImgUrl: 'originals/priv.webp',
      vectorStatus: VectorStatus.PENDING_VECTOR,
      room: { id: roomId, name: 'Lobi Utama' },
      custodyRoom: { id: posId, name: 'Pos Satpam Utama' },
      createdAt: new Date(),
    });

    const samplePng = await sharp({
      create: { width: 40, height: 40, channels: 3, background: { r: 20, g: 120, b: 220 } },
    })
      .png()
      .toBuffer();

    const createRes = await request(app)
      .post('/sukaketemu/api/reports')
      .set('Cookie', [`skt_sid=${finderSid}`])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.DOKUMEN_KTM)
      .field('title', 'KTM UIN Suka Informatika')
      .field('roomId', roomId)
      .field('custodyStatus', CustodyStatus.DITITIPKAN_POS)
      .field('custodyRoomId', posId)
      .attach('image', samplePng, { filename: 'ktm.png', contentType: 'image/png' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.vectorStatus).toBe(VectorStatus.PENDING_VECTOR);
    expect(storageLib.uploadToPublicBucket).toHaveBeenCalledTimes(1);
    expect(storageLib.uploadToPrivateBucket).toHaveBeenCalledTimes(1);

    // Non-sensitive item without isPrivacyBlur uploads unblurred public image (identical to normalized original)
    vi.mocked(storageLib.uploadToPublicBucket).mockClear();
    vi.mocked(storageLib.uploadToPrivateBucket).mockClear();
    mockPrisma.room.findUnique.mockResolvedValueOnce({ id: roomId, isSecurity: false });
    const crispRes = await request(app)
      .post('/sukaketemu/api/reports')
      .set('Cookie', [`skt_sid=${finderSid}`])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.ELEKTRONIK)
      .field('title', 'Kalkulator Casio Tidak Diblur')
      .field('roomId', roomId)
      .field('custodyStatus', CustodyStatus.DIBAWA_PENEMU)
      .field('isPrivacyBlur', 'false')
      .attach('image', samplePng, { filename: 'calc.png', contentType: 'image/png' });

    expect(crispRes.status).toBe(201);
    const pubBuf = vi.mocked(storageLib.uploadToPublicBucket).mock.calls[0][0];
    const privBuf = vi.mocked(storageLib.uploadToPrivateBucket).mock.calls[0][0];
    expect(pubBuf.equals(privBuf)).toBe(true);

    // Stranger tanpa klaim VERIFIED ditolak akses signed URL foto asli (403)
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-found-1',
      userId: 'finder-1',
      privateImgUrl: 'originals/priv.webp',
    });
    mockPrisma.claim.findFirst.mockResolvedValue(null);

    const deniedRes = await request(app)
      .get('/sukaketemu/api/reports/rep-found-1/private-image')
      .set('Cookie', [`skt_sid=${strangerSid}`]);
    expect(deniedRes.status).toBe(403);

    // Pembuat laporan berhak mendapatkan signed URL foto asli (200)
    const allowedRes = await request(app)
      .get('/sukaketemu/api/reports/rep-found-1/private-image')
      .set('Cookie', [`skt_sid=${finderSid}`]);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.signedUrl).toBe('https://supabase.test/signed/priv.webp');
  });

  it('handles manual claim verification, 6-digit OTP ticket, and handover completion', async () => {
    const now = Math.floor(Date.now() / 1000);
    const ownerSid = 'sid-owner';
    const satpamSid = 'sid-satpam';

    redisStore.set(`sess:data:${ownerSid}`, {
      value: {
        sid: ownerSid,
        userId: 'owner-1',
        mysukaUserId: 'sub-owner',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });
    redisStore.set(`sess:data:${satpamSid}`, {
      value: {
        sid: satpamSid,
        userId: 'satpam-1',
        mysukaUserId: null,
        role: Role.SATPAM,
        authSource: AuthSource.local,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    // 1. Owner submits claim
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'report-1',
      userId: 'finder-1',
      type: ReportType.FOUND,
      status: ReportStatus.OPEN,
    });
    mockPrisma.claim.findFirst.mockResolvedValue(null);
    mockPrisma.claim.create.mockResolvedValue({
      id: 'claim-1',
      reportId: 'report-1',
      claimantId: 'owner-1',
      challengeAnswer: 'Gantungan kunci biru bertuliskan Informatika',
      status: ClaimStatus.PENDING,
    });

    const submitRes = await request(app)
      .post('/sukaketemu/api/reports/report-1/claims')
      .set('Cookie', [`skt_sid=${ownerSid}`])
      .send({ challengeAnswer: 'Gantungan kunci biru bertuliskan Informatika' });

    expect(submitRes.status).toBe(201);

    // 2. Satpam approves claim -> issues QR + 6-digit OTP in Redis
    mockPrisma.claim.findUnique.mockResolvedValue({
      id: 'claim-1',
      reportId: 'report-1',
      claimantId: 'owner-1',
      status: ClaimStatus.PENDING,
      report: {
        id: 'report-1',
        userId: 'finder-1',
        status: ReportStatus.IN_VERIFICATION,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
      },
    });
    mockPrisma.claim.findFirst.mockResolvedValue(null);
    mockPrisma.claim.update.mockImplementation(async ({ data }) => ({
      id: 'claim-1',
      reportId: 'report-1',
      claimantId: 'owner-1',
      ...data,
    }));

    const approveRes = await request(app)
      .patch('/sukaketemu/api/claims/claim-1/verify')
      .set('Cookie', [`skt_sid=${satpamSid}`])
      .send({ decision: 'APPROVE' });

    expect(approveRes.status).toBe(200);
    const qrTicketToken = approveRes.body.data.qrTicketToken as string;
    expect(qrTicketToken).toMatch(/^SKT-TKT-/);

    // 3. Owner reads ticket (OTP visible only to claimant)
    mockPrisma.claim.findUnique.mockResolvedValue({
      id: 'claim-1',
      claimantId: 'owner-1',
      status: ClaimStatus.VERIFIED,
      qrTicketToken,
    });

    const ticketRes = await request(app)
      .get('/sukaketemu/api/claims/claim-1/ticket')
      .set('Cookie', [`skt_sid=${ownerSid}`]);

    expect(ticketRes.status).toBe(200);
    expect(ticketRes.body.otp).toMatch(/^\d{6}$/);
    expect(ticketRes.body.expiresInSeconds).toBe(300);

    // 4. Satpam verifies wrong OTP -> 400, then valid OTP -> 200 & OTP deleted
    mockPrisma.claim.findFirst.mockResolvedValue({
      id: 'claim-1',
      reportId: 'report-1',
      claimantId: 'owner-1',
      status: ClaimStatus.VERIFIED,
      qrTicketToken,
      report: {
        id: 'report-1',
        userId: 'finder-1',
        status: ReportStatus.READY_FOR_HANDOVER,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
      },
    });

    const badOtpRes = await request(app)
      .post('/sukaketemu/api/claims/handover/verify')
      .set('Cookie', [`skt_sid=${satpamSid}`])
      .send({ qrTicketToken, otp: '000000' });

    expect(badOtpRes.status).toBe(400);

    const goodOtpRes = await request(app)
      .post('/sukaketemu/api/claims/handover/verify')
      .set('Cookie', [`skt_sid=${satpamSid}`])
      .send({ qrTicketToken, otp: ticketRes.body.otp });

    expect(goodOtpRes.status).toBe(200);
    expect(redisStore.has('otp:claim:claim-1')).toBe(false);
  });

  it('returns authenticated user shape on /auth/me, refreshes session, and cancels pending claim', async () => {
    const now = Math.floor(Date.now() / 1000);
    const sid = 'sid-me-test';
    redisStore.set(`sess:data:${sid}`, {
      value: {
        sid,
        userId: 'user-me-1',
        mysukaUserId: '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-me-1',
      mysukaUserId: '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234',
      name: 'Bayu Wicaksono',
      nimNip: '23106050001',
      photoUrl: null,
      role: Role.USER,
    });

    const meRes = await request(app)
      .get('/sukaketemu/api/auth/me')
      .set('Cookie', [`skt_sid=${sid}`]);

    expect(meRes.status).toBe(200);
    expect(meRes.body.authenticated).toBe(true);
    expect(meRes.body.user.sub).toBe('2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234');
    expect(meRes.body.authSource).toBe('mysuka');

    const refreshRes = await request(app)
      .post('/sukaketemu/api/auth/refresh')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.authenticated).toBe(true);

    mockPrisma.claim.findUnique.mockResolvedValue({
      id: 'claim-pending-1',
      reportId: 'report-1',
      claimantId: 'user-me-1',
      status: ClaimStatus.PENDING,
    });
    mockPrisma.claim.count.mockResolvedValue(0);

    const cancelRes = await request(app)
      .delete('/sukaketemu/api/claims/claim-pending-1')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(cancelRes.status).toBe(200);
    expect(mockPrisma.claim.delete).toHaveBeenCalledWith({ where: { id: 'claim-pending-1' } });
  });

  it('enforces security guards: blocks SVG upload, rejects non-owner /matches, blocks claim on LOST, locks OTP after 5 fails, and rejects spoofed Host CSRF', async () => {
    const now = Math.floor(Date.now() / 1000);
    const sid = 'sid-sec-1';
    redisStore.set(`sess:data:${sid}`, {
      value: {
        sid,
        userId: 'user-sec-1',
        mysukaUserId: 'sub-sec-1',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    // 1. Spoofed Host + Origin rejected by CSRF check
    const csrfRes = await request(app)
      .post('/sukaketemu/api/auth/refresh')
      .set('Host', 'evil.example.com')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(csrfRes.status).toBe(403);

    // 1b. Comma-separated FRONTEND_ORIGIN with trailing slash is normalized and allowed
    const prevFrontendOrigin = process.env.FRONTEND_ORIGIN;
    process.env.FRONTEND_ORIGIN = 'https://sukaketemu.vercel.app/, https://mysuka.web.id';
    try {
      const allowedOriginRes = await request(app)
        .post('/sukaketemu/api/auth/refresh')
        .set('Origin', 'https://sukaketemu.vercel.app')
        .set('Cookie', [`skt_sid=${sid}`]);
      expect(allowedOriginRes.status).toBe(200);
      expect(allowedOriginRes.headers['access-control-allow-origin']).toBe(
        'https://sukaketemu.vercel.app'
      );
    } finally {
      if (prevFrontendOrigin === undefined) {
        delete process.env.FRONTEND_ORIGIN;
      } else {
        process.env.FRONTEND_ORIGIN = prevFrontendOrigin;
      }
    }

    // 2. SVG upload rejected with 400 JSON (not 500)
    const svgRes = await request(app)
      .post('/sukaketemu/api/reports')
      .set('Cookie', [`skt_sid=${sid}`])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.LAINNYA)
      .field('title', 'Test SVG')
      .field('roomId', '11111111-1111-4111-8111-111111111111')
      .field('custodyStatus', CustodyStatus.DIBAWA_PENEMU)
      .attach('image', Buffer.from('<svg></svg>'), {
        filename: 'evil.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);

    // 3. /reports/:id/matches requires auth and owner/staff
    const matchReportId = '22222222-2222-4222-8222-222222222222';
    const unauthMatchRes = await request(app).get(`/sukaketemu/api/reports/${matchReportId}/matches`);
    expect(unauthMatchRes.status).toBe(401);

    mockPrisma.report.findUnique.mockResolvedValue({ id: matchReportId, userId: 'other-user' });
    const forbiddenMatchRes = await request(app)
      .get(`/sukaketemu/api/reports/${matchReportId}/matches`)
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(forbiddenMatchRes.status).toBe(403);

    // 4. Claim on LOST report rejected with 400
    mockPrisma.report.findUnique.mockResolvedValue({
      id: 'rep-lost-1',
      userId: 'other-user',
      type: ReportType.LOST,
      status: ReportStatus.OPEN,
    });
    const lostClaimRes = await request(app)
      .post('/sukaketemu/api/reports/rep-lost-1/claims')
      .set('Cookie', [`skt_sid=${sid}`])
      .send({ challengeAnswer: 'Ciri rahasia minimal 5 char' });
    expect(lostClaimRes.status).toBe(400);

    // 5. 3 failed OTP attempts invalidate OTP ticket (TC-STF-N06 / TC-NEG-P05)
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

    for (let i = 0; i < 3; i++) {
      const failRes = await request(app)
        .post('/sukaketemu/api/claims/handover/verify')
        .set('Cookie', [`skt_sid=${sid}`])
        .send({ qrTicketToken: 'SKT-TKT-LOCK', otp: '999999' });
      expect(failRes.status).toBe(400);
    }
    expect(redisStore.has('otp:claim:claim-lock-1')).toBe(false);

    // 5b. Owner with VERIFIED claim can refresh expired OTP; non-owner gets 403; PENDING gets 400 (TC-RTE-01 & TC-USR-N06)
    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-refresh-1',
      reportId: 'rep-1',
      claimantId: 'user-sec-1',
      status: ClaimStatus.VERIFIED,
    });
    mockPrisma.claim.update.mockResolvedValueOnce({ id: 'claim-refresh-1' });
    const refreshOkRes = await request(app)
      .post('/sukaketemu/api/claims/claim-refresh-1/otp/refresh')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(refreshOkRes.status).toBe(200);
    expect(refreshOkRes.body.otp).toMatch(/^\d{6}$/);
    expect(refreshOkRes.body.qrTicketToken).toMatch(/^SKT-TKT-/);

    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-refresh-2',
      reportId: 'rep-1',
      claimantId: 'other-owner',
      status: ClaimStatus.VERIFIED,
    });
    const refreshForbiddenRes = await request(app)
      .post('/sukaketemu/api/claims/claim-refresh-2/otp/refresh')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(refreshForbiddenRes.status).toBe(403);

    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-refresh-3',
      reportId: 'rep-1',
      claimantId: 'user-sec-1',
      status: ClaimStatus.PENDING,
    });
    const refreshPendingRes = await request(app)
      .post('/sukaketemu/api/claims/claim-refresh-3/otp/refresh')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(refreshPendingRes.status).toBe(400);

    // 6. Sec-Fetch-Site: same-site without Origin rejected by CSRF check
    const sameSiteCsrfRes = await request(app)
      .post('/sukaketemu/api/auth/refresh')
      .set('Sec-Fetch-Site', 'same-site')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(sameSiteCsrfRes.status).toBe(403);

    // 7. Spoofed image/jpeg payload rejected cleanly with 400 (not 500 or raw sharp error)
    mockPrisma.room.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      isSecurity: false,
    });
    const fakeJpgRes = await request(app)
      .post('/sukaketemu/api/reports')
      .set('Cookie', [`skt_sid=${sid}`])
      .field('type', ReportType.FOUND)
      .field('category', ItemCategory.LAINNYA)
      .field('title', 'Spoofed JPEG')
      .field('roomId', '11111111-1111-4111-8111-111111111111')
      .field('custodyStatus', CustodyStatus.DIBAWA_PENEMU)
      .attach('image', Buffer.from('not-actually-a-jpeg'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    expect(fakeJpgRes.status).toBe(400);

    // 8. SATPAM/ADMIN cannot self-approve their own claim
    redisStore.set('sess:data:sid-satpam-self', {
      value: {
        sid: 'sid-satpam-self',
        userId: 'satpam-self-1',
        mysukaUserId: null,
        role: Role.SATPAM,
        authSource: AuthSource.local,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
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
      .patch('/sukaketemu/api/claims/claim-self-1/verify')
      .set('Cookie', ['skt_sid=sid-satpam-self'])
      .send({ decision: 'APPROVE' });
    expect(selfApproveRes.status).toBe(403);

    // 9. GET /claims/pos-queue blocks USER (403) and returns queue for SATPAM (200)
    const userQueueRes = await request(app)
      .get('/sukaketemu/api/claims/pos-queue')
      .set('Cookie', [`skt_sid=${sid}`]);
    expect(userQueueRes.status).toBe(403);

    mockPrisma.claim.findMany.mockResolvedValueOnce([
      {
        id: 'claim-q-1',
        status: ClaimStatus.PENDING,
        challengeAnswer: 'Ada stiker FST di tutup botol',
        createdAt: new Date(),
        claimant: { id: 'u-1', name: 'Budi Santoso', nimNip: '23106050011' },
        report: {
          id: 'rep-q-1',
          title: 'Botol Minum Hijau',
          category: ItemCategory.BOTOL_MINUM,
          publicImgUrl: 'https://supabase.test/public/botol.webp',
          privateImgUrl: 'originals/botol.webp',
          status: ReportStatus.IN_VERIFICATION,
          createdAt: new Date(),
          custodyRoom: {
            id: 'pos-1',
            name: 'Pos Satpam Utama',
            floor: { number: 1, building: { name: 'Gedung FST' } },
          },
        },
      },
    ]);
    const satpamQueueRes = await request(app)
      .get('/sukaketemu/api/claims/pos-queue')
      .set('Cookie', ['skt_sid=sid-satpam-self']);
    expect(satpamQueueRes.status).toBe(200);
    expect(satpamQueueRes.body.data).toHaveLength(1);
    expect(satpamQueueRes.body.data[0].report.hasPrivateImage).toBe(true);
    expect(satpamQueueRes.body.data[0].report.privateImgUrl).toBeUndefined();
  });

  it('supports PATCH /reports/:id (owner update & 403 non-owner) and DELETE /reports/:id (owner delete & 409 on VERIFIED claim)', async () => {
    const now = Date.now();
    const ownerSid = 'sid-report-owner-1';
    const otherSid = 'sid-report-other-2';

    redisStore.set(`sess:data:${ownerSid}`, {
      value: {
        sid: ownerSid,
        userId: 'owner-user-1',
        mysukaUserId: null,
        role: Role.USER,
        authSource: AuthSource.local,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    redisStore.set(`sess:data:${otherSid}`, {
      value: {
        sid: otherSid,
        userId: 'other-user-2',
        mysukaUserId: null,
        role: Role.USER,
        authSource: AuthSource.local,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    // 1. Non-owner PATCH returns 403
    mockPrisma.report.findUnique.mockResolvedValueOnce({
      id: 'rep-edit-1',
      userId: 'owner-user-1',
      type: ReportType.LOST,
      status: ReportStatus.OPEN,
      title: 'Dompet Kulit Coklat',
      description: 'Hilang di kantin',
      category: ItemCategory.TAS_DOMPET,
      roomId: 'room-1',
      custodyStatus: null,
      custodyRoomId: null,
      finderContact: null,
    });
    const forbiddenPatchRes = await request(app)
      .patch('/sukaketemu/api/reports/rep-edit-1')
      .set('Cookie', [`skt_sid=${otherSid}`])
      .send({ title: 'Dompet Diubah Pihak Lain' });
    expect(forbiddenPatchRes.status).toBe(403);

    // 2. Owner PATCH updates title and resets vectorStatus to PENDING_VECTOR
    mockPrisma.report.findUnique.mockResolvedValueOnce({
      id: 'rep-edit-1',
      userId: 'owner-user-1',
      type: ReportType.LOST,
      status: ReportStatus.OPEN,
      title: 'Dompet Kulit Coklat',
      description: 'Hilang di kantin',
      category: ItemCategory.TAS_DOMPET,
      roomId: 'room-1',
      custodyStatus: null,
      custodyRoomId: null,
      finderContact: null,
    });
    mockPrisma.report.update.mockResolvedValueOnce({
      id: 'rep-edit-1',
      type: ReportType.LOST,
      category: ItemCategory.TAS_DOMPET,
      title: 'Dompet Kulit Hitam',
      description: 'Hilang di kantin',
      custodyStatus: null,
      custodyRoomId: null,
      finderContact: null,
      status: ReportStatus.OPEN,
      vectorStatus: VectorStatus.PENDING_VECTOR,
      roomId: 'room-1',
      updatedAt: new Date(),
    });
    const ownerPatchRes = await request(app)
      .patch('/sukaketemu/api/reports/rep-edit-1')
      .set('Cookie', [`skt_sid=${ownerSid}`])
      .send({ title: 'Dompet Kulit Hitam' });
    expect(ownerPatchRes.status).toBe(200);
    expect(ownerPatchRes.body.data.title).toBe('Dompet Kulit Hitam');
    expect(ownerPatchRes.body.data.vectorStatus).toBe(VectorStatus.PENDING_VECTOR);
    expect(mockPrisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rep-edit-1' },
        data: expect.objectContaining({
          title: 'Dompet Kulit Hitam',
          vectorStatus: VectorStatus.PENDING_VECTOR,
        }),
      })
    );

    // 3. DELETE /reports/:id returns 409 when VERIFIED claim exists
    mockPrisma.report.findUnique.mockResolvedValueOnce({
      id: 'rep-del-1',
      userId: 'owner-user-1',
      publicImgUrl: 'https://supabase.test/storage/v1/object/public/sukaketemu-public/reports/pub.webp',
      privateImgUrl: 'originals/priv.webp',
    });
    mockPrisma.claim.findFirst.mockResolvedValueOnce({ id: 'claim-verified-1' });
    const conflictDelRes = await request(app)
      .delete('/sukaketemu/api/reports/rep-del-1')
      .set('Cookie', [`skt_sid=${ownerSid}`]);
    expect(conflictDelRes.status).toBe(409);

    // 4. Owner DELETE succeeds when no VERIFIED/COMPLETED claim exists and cleans up storage
    mockPrisma.report.findUnique.mockResolvedValueOnce({
      id: 'rep-del-1',
      userId: 'owner-user-1',
      publicImgUrl: 'https://supabase.test/storage/v1/object/public/sukaketemu-public/reports/pub.webp',
      privateImgUrl: 'originals/priv.webp',
    });
    mockPrisma.claim.findFirst.mockResolvedValueOnce(null);
    mockPrisma.claim.deleteMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.report.delete.mockResolvedValueOnce({ id: 'rep-del-1' });
    const ownerDelRes = await request(app)
      .delete('/sukaketemu/api/reports/rep-del-1')
      .set('Cookie', [`skt_sid=${ownerSid}`]);
    expect(ownerDelRes.status).toBe(200);
    expect(mockPrisma.claim.deleteMany).toHaveBeenCalledWith({ where: { reportId: 'rep-del-1' } });
    expect(mockPrisma.report.delete).toHaveBeenCalledWith({ where: { id: 'rep-del-1' } });
    expect(storageLib.deleteUploadedImages).toHaveBeenCalledWith(
      'reports/pub.webp',
      'originals/priv.webp'
    );
  });

  it('supports admin staff management, notifications API, and date-filtered analytics', async () => {
    const now = Math.floor(Date.now() / 1000);
    const adminSid = 'sid-admin-p2';
    const userSid = 'sid-user-p2';

    redisStore.set(`sess:data:${adminSid}`, {
      value: {
        sid: adminSid,
        userId: 'admin-p2-1',
        mysukaUserId: null,
        role: Role.ADMIN,
        authSource: AuthSource.local,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });
    redisStore.set(`sess:data:${userSid}`, {
      value: {
        sid: userSid,
        userId: 'user-p2-1',
        mysukaUserId: 'sub-user-p2-1',
        role: Role.USER,
        authSource: AuthSource.mysuka,
        createdAt: now,
        lastActivityAt: now,
        lastIdpCheckAt: now,
      },
      ttl: 3600,
    });

    // 1. /admin/staff rejects non-ADMIN with 403 and returns sanitized staff list to ADMIN
    const nonAdminStaffRes = await request(app)
      .get('/sukaketemu/api/admin/staff')
      .set('Cookie', [`skt_sid=${userSid}`]);
    expect(nonAdminStaffRes.status).toBe(403);

    mockPrisma.user.findMany.mockResolvedValueOnce([
      {
        id: 'satpam-p2-1',
        name: 'Petugas Pos',
        email: 'satpam@sukaketemu.local',
        role: Role.SATPAM,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const adminStaffRes = await request(app)
      .get('/sukaketemu/api/admin/staff')
      .set('Cookie', [`skt_sid=${adminSid}`]);
    expect(adminStaffRes.status).toBe(200);
    expect(adminStaffRes.body.data).toHaveLength(1);
    expect(adminStaffRes.body.data[0].passwordHash).toBeUndefined();

    // 2. /notifications returns user's notifications & unreadCount
    mockPrisma.notification.findMany.mockResolvedValueOnce([
      {
        id: 'notif-1',
        type: 'CLAIM_VERIFIED',
        title: 'Klaim Disetujui',
        message: 'Tiket QR siap digunakan',
        reportId: 'rep-1',
        claimId: 'claim-1',
        isRead: false,
        createdAt: new Date(),
      },
    ]);
    mockPrisma.notification.count.mockResolvedValueOnce(1);

    const notifRes = await request(app)
      .get('/sukaketemu/api/notifications')
      .set('Cookie', [`skt_sid=${userSid}`]);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBe(1);
    expect(notifRes.body.data[0].id).toBe('notif-1');

    // 3. /analytics/hotspots rejects invalid date range and serves valid range
    const badRangeRes = await request(app)
      .get('/sukaketemu/api/analytics/hotspots?from=2026-12-10&to=2026-12-01')
      .set('Cookie', [`skt_sid=${adminSid}`]);
    expect(badRangeRes.status).toBe(400);

    mockPrisma.$queryRaw.mockResolvedValue([]);
    const okRangeRes = await request(app)
      .get('/sukaketemu/api/analytics/hotspots?from=2026-12-01&to=2026-12-08')
      .set('Cookie', [`skt_sid=${adminSid}`]);
    expect(okRangeRes.status).toBe(200);
  });
});
