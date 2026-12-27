import { vi } from 'vitest';
import { AuthSource, Role } from '@prisma/client';
import {type LocalSession} from '../src/lib/session';

export const API_PREFIX = '/sukaketemu/api';

const qaState = vi.hoisted(() => {
  const makeModel = () => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
    aggregate: vi.fn(),
    groupBy: vi.fn(),
  });

  return {
    redisStore: new Map<string, { value: unknown; ttl: number }>(),
    redisSets: new Map<string, Set<string>>(),
    mockPrisma: {
      $queryRaw: vi.fn(),
      $transaction: vi.fn(),
      user: makeModel(),
 
      report: makeModel(),
      room: makeModel(),
      claim: makeModel(),
      notification: makeModel(),
      auditLog: makeModel(),
    } as Record<string, any>,
  };
});

export const redisStore = qaState.redisStore;
export const redisSets = qaState.redisSets;
export const mockPrisma = qaState.mockPrisma;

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

export function resetQaMocks(): void {
  redisStore.clear();
  redisSets.clear();
  vi.clearAllMocks();
  mockPrisma.$transaction.mockImplementation(async (cb: (db: typeof mockPrisma) => unknown) =>
    cb(mockPrisma)
  );
}

export function seedSession(
  sid: string,
  overrides: Partial<LocalSession> = {},
  ttl = 3600
): void {
  const now = Math.floor(Date.now() / 1000);
  redisStore.set(`sess:data:${sid}`, {
    value: {
      sid,
      userId: 'user-default',
      mysukaUserId: 'sub-default',
      role: Role.USER,
      authSource: AuthSource.mysuka,
      createdAt: now,
      lastActivityAt: now,
      lastIdpCheckAt: now,
      ...overrides,
    } satisfies LocalSession,
    ttl,
  });
}