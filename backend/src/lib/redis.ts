import { Redis } from '@upstash/redis';

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || 'https://placeholder.upstash.io',
  token: process.env.UPSTASH_REDIS_REST_TOKEN || 'placeholder',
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
