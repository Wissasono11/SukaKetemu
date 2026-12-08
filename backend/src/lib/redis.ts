import { Redis } from '@upstash/redis';

const isProdEnv = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

if (isProdEnv && (!redisUrl || !redisToken)) {
  throw new Error('UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN wajib dikonfigurasi di produksi');
}

export const redis = new Redis({
  url: redisUrl || 'https://placeholder.upstash.io',
  token: redisToken || 'placeholder',
});

// Pemisahan namespace wajib (Kontrak SukaKetemu Bagian 4)
export const REDIS_KEYS = {
  ssoTx: (state: string) => `sso:tx:${state}`,             // TTL 300 dtk (PKCE verifier & tx binding)
  ssoJti: (jti: string) => `sso:jti:${jti}`,               // TTL 120 dtk (anti-replay handoff/logout JWT)
  session: (sid: string) => `sess:data:${sid}`,            // Sesi lokal SukaKetemu
  userSessions: (sub: string) => `sess:sub:${sub}`,        // Set SID aktif per mysuka_user_id (untuk back-channel logout)
  otp: (claimId: string) => `otp:claim:${claimId}`,        // Namespace khusus OTP serah terima (TERPISAH)
  otpFail: (claimId: string) => `otp:fail:${claimId}`,   // Hitung kegagalan OTP per klaim
  rateLimit: (bucket: string, key: string) => `rl:${bucket}:${key}`, // Rate limiter endpoint
};
