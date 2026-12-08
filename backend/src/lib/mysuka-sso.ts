import crypto from 'crypto';
import type { JWTPayload } from 'jose';
import { z } from 'zod';
import { redis, REDIS_KEYS } from './redis';

const MAX_TOKEN_LIFETIME_SEC = 60;
const CLOCK_TOLERANCE_SEC = 30;

// Dipertahankan hanya untuk static file-tracing Vercel (@vercel/nft) tanpa dieksekusi saat runtime CJS
if (process.env.VERCEL_NFT_TRACE_NEVER === '1') {
  void import('jose');
}

const loadJose = new Function('return import("jose")') as () => Promise<typeof import('jose')>;

let cachedJwks: ReturnType<typeof import('jose').createRemoteJWKSet> | null = null;
let cachedJwksUrl = '';

export function getSsoConfig() {
  const issuer = (process.env.MYSUKA_ISSUER || process.env.SSO_ISSUER || 'https://mysuka.web.id').replace(/\/+$/, '');
  const clientId = process.env.MYSUKA_CLIENT_ID || process.env.SSO_SERVICE_ID || 'sukaketemu';
  const clientSecret = process.env.MYSUKA_CLIENT_SECRET || process.env.SSO_CLIENT_SECRET || '';
  const callbackUrl =
    process.env.MYSUKA_CALLBACK_URL ||
    process.env.SSO_CALLBACK_URL ||
    `${issuer}/sukaketemu/sso-callback`;
  const jwksUrl =
    process.env.MYSUKA_JWKS_URL ||
    process.env.SSO_JWKS_URL ||
    `${issuer}/.well-known/jwks.json`;
  const exchangeUrl =
    process.env.MYSUKA_EXCHANGE_URL ||
    process.env.SSO_EXCHANGE_URL ||
    `${issuer}/api/sso/exchange`;

  return { issuer, clientId, clientSecret, callbackUrl, jwksUrl, exchangeUrl };
}

async function getJwks() {
  const { jwksUrl } = getSsoConfig();
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    const { createRemoteJWKSet } = await loadJose();
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl), {
      cooldownDuration: 30_000,
      timeoutDuration: 3_000,
    });
    cachedJwksUrl = jwksUrl;
  }
  return cachedJwks;
}

export class SsoError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    public readonly errorDescription: string
  ) {
    super(errorDescription);
  }
}

export function generatePkceTransaction() {
  const state = crypto.randomBytes(32).toString('base64url');
  const codeVerifier = crypto.randomBytes(48).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  const txBinding = crypto.randomBytes(24).toString('base64url');

  return { state, codeVerifier, codeChallenge, txBinding };
}

export function timingSafeMatch(expected: string, actual: string): boolean {
  if (!expected || !actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getProfileClaimsSchema(typ: 'mysuka_sso' | 'mysuka_widget') {
  const { issuer, clientId } = getSsoConfig();

  return z.object({
    iss: z.literal(issuer),
    aud: z.literal(clientId),
    sub: z.string().uuid(),
    iat: z.number(),
    exp: z.number(),
    jti: z.string().min(8),
    typ: z.literal(typ),
    service_id: z.literal(clientId),
    sid: z.string().optional(),
    profile: z.object({
      nim_nip: z.string().nullable().optional(),
      email: z.string().email(),
      name: z.string().min(1),
      role: z.string(),
      status: z.string(),
      photo_url: z.string().nullable().optional(),
    }),
  });
}

export type VerifiedHandoffClaims = z.infer<ReturnType<typeof getProfileClaimsSchema>> & {
  profile: { status: 'active' };
};

function validateProfileJwtClaims(
  payload: JWTPayload,
  typ: 'mysuka_sso' | 'mysuka_widget'
): VerifiedHandoffClaims {
  const parsed = getProfileClaimsSchema(typ).safeParse(payload);
  if (!parsed.success) {
    throw new SsoError(400, 'invalid_grant', 'Klaim JWT tidak valid.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (parsed.data.iat > now + CLOCK_TOLERANCE_SEC) {
    throw new SsoError(400, 'invalid_grant', 'Timestamp iat token tidak valid.');
  }

  if (parsed.data.exp - parsed.data.iat > MAX_TOKEN_LIFETIME_SEC) {
    throw new SsoError(400, 'invalid_grant', 'Umur token melebihi batas kontrak.');
  }

  if (parsed.data.profile.status !== 'active') {
    throw new SsoError(403, 'access_denied', 'Akun My-SUKA tidak aktif atau diblokir.');
  }

  return parsed.data as VerifiedHandoffClaims;
}

export function validateHandoffClaims(payload: JWTPayload): VerifiedHandoffClaims {
  return validateProfileJwtClaims(payload, 'mysuka_sso');
}

export function validateWidgetClaims(payload: JWTPayload): VerifiedHandoffClaims {
  return validateProfileJwtClaims(payload, 'mysuka_widget');
}

async function verifySignedJwt(token: string): Promise<JWTPayload> {
  if (typeof token !== 'string' || !token || token.length > 8192) {
    throw new SsoError(400, 'invalid_grant', 'Token kosong atau melebihi batas panjang.');
  }

  const { issuer, clientId } = getSsoConfig();
  try {
    const [{ decodeProtectedHeader, jwtVerify }, jwks] = await Promise.all([loadJose(), getJwks()]);
    const header = decodeProtectedHeader(token);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      throw new SsoError(400, 'invalid_grant', 'Header token RS256/kid tidak valid.');
    }

    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ['RS256'],
      issuer,
      audience: clientId,
      clockTolerance: CLOCK_TOLERANCE_SEC,
      requiredClaims: ['exp', 'iat', 'iss', 'aud', 'sub', 'jti'],
    });
    return payload;
  } catch (err) {
    if (err instanceof SsoError) throw err;
    throw new SsoError(400, 'invalid_grant', 'Signature atau masa berlaku token tidak valid.');
  }
}

/**
 * Menukar one-time authorization code (TTL maks 30 dtk) di server-to-server
 */
export async function exchangeAuthorizationCode(code: string, codeVerifier: string) {
  const { clientId, clientSecret, callbackUrl, exchangeUrl } = getSsoConfig();
  const response = await fetch(exchangeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: callbackUrl,
      code_verifier: codeVerifier,
    }),
    signal: AbortSignal.timeout(5000),
  });

  if (response.status === 403) {
    throw new SsoError(403, 'access_denied', 'Akun tidak aktif atau tidak diizinkan.');
  }
  if (!response.ok) {
    throw new SsoError(400, 'invalid_grant', 'Authorization code is invalid or expired.');
  }

  const data = (await response.json()) as { access_token?: string; token_type?: string };
  if (!data.access_token || (data.token_type && data.token_type !== 'Bearer')) {
    throw new SsoError(400, 'invalid_grant', 'Authorization code is invalid or expired.');
  }
  return data.access_token;
}

/**
 * Verifikasi penuh Handoff JWT (RS256+kid, JWKS, claims, sid, status active, & replay protection jti)
 */
export async function verifyHandoffJwt(token: string): Promise<VerifiedHandoffClaims> {
  const payload = await verifySignedJwt(token);
  const claims = validateHandoffClaims(payload);
  if (typeof claims.sid !== 'string' || !claims.sid) {
    throw new SsoError(400, 'invalid_grant', 'Klaim sid pada handoff token wajib ada.');
  }

  // Deduplikasi jti (anti-replay): SET NX mengembalikan null jika jti sudah pernah dipakai
  const jtiTtl = Math.max(claims.exp - Math.floor(Date.now() / 1000) + CLOCK_TOLERANCE_SEC, 60);
  const isFresh = await redis.set(REDIS_KEYS.ssoJti(claims.jti), '1', {
    nx: true,
    ex: jtiTtl,
  });
  if (!isFresh) {
    throw new SsoError(400, 'invalid_grant', 'Token handoff sudah pernah digunakan.');
  }

  return claims;
}

/**
 * Verifikasi Widget JWT My-SUKA (RS256+kid, typ=mysuka_widget, profile.status=active)
 */
export async function verifyWidgetJwt(token: string): Promise<VerifiedHandoffClaims> {
  const payload = await verifySignedJwt(token);
  return validateWidgetClaims(payload);
}

export function validateBackchannelLogoutClaims(payload: JWTPayload) {
  const { issuer, clientId } = getSsoConfig();

  const schema = z.object({
    iss: z.literal(issuer),
    aud: z.literal(clientId),
    sub: z.string().uuid(),
    iat: z.number(),
    exp: z.number(),
    jti: z.string().min(8),
    typ: z.literal('mysuka_backchannel_logout'),
    sid: z.string().optional(),
  });

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new SsoError(400, 'invalid_grant', 'Logout token claims tidak valid.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (parsed.data.iat > now + CLOCK_TOLERANCE_SEC) {
    throw new SsoError(400, 'invalid_grant', 'Timestamp iat logout token tidak valid.');
  }

  if (parsed.data.exp - parsed.data.iat > MAX_TOKEN_LIFETIME_SEC) {
    throw new SsoError(400, 'invalid_grant', 'Umur logout token melebihi batas kontrak.');
  }

  return parsed.data;
}

export async function verifyBackchannelLogoutJwt(token: string) {
  const payload = await verifySignedJwt(token);
  const claims = validateBackchannelLogoutClaims(payload);
  if (typeof claims.sid !== 'string' || !claims.sid) {
    throw new SsoError(400, 'invalid_grant', 'Klaim sid pada logout token wajib ada.');
  }
  return claims;
}
