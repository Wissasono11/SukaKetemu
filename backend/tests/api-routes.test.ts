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
      update: vi.fn(),
      create: vi.fn(),
    },
    room: {
      findUnique: vi.fn(),
    },
    report: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    claim: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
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
      role: Role.OWNER,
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
    expect(sidCookie).toContain('Path=/sukaketemu');

    // Sesi SSO dilarang memanggil local-logout (wajib pakai Kembali ke My-SUKA)
    const sidValue = sidCookie!.split(';')[0];
    const logoutRes = await request(app)
      .post('/sukaketemu/api/auth/local-logout')
      .set('Cookie', [sidValue]);
    expect(logoutRes.status).toBe(403);
    expect(logoutRes.body.error).toBe('access_denied');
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
        role: Role.OWNER,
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
        role: Role.FINDER,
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
        role: Role.OWNER,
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
        role: Role.OWNER,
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
});
