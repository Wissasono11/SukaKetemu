import crypto from 'crypto';
import { describe, it, expect, beforeAll } from 'vitest';
import sharp from 'sharp';
import { AuthSource, Role } from '@prisma/client';
import {
  generatePkceTransaction,
  SsoError,
  validateBackchannelLogoutClaims,
  validateHandoffClaims,
  validateWidgetClaims,
} from '../src/lib/mysuka-sso';
import { isSessionExpired, type LocalSession } from '../src/lib/session';
import { sanitizeInternalReturnTo } from '../src/routes/auth.routes';
import { encryptSecretFeature, decryptSecretFeature } from '../src/utils/encryption';
import { maskReporterName } from '../src/utils/privacy';
import { maskImageForPublic, normalizeOriginalImage } from '../src/lib/storage';

describe('My-SUKA SSO helpers & session policy', () => {
  beforeAll(() => {
    process.env.MYSUKA_ISSUER = 'https://mysuka.web.id';
    process.env.MYSUKA_CLIENT_ID = 'sukaketemu';
  });

  it('generates valid PKCE S256 verifier and challenge', () => {
    const tx = generatePkceTransaction();
    const expectedChallenge = crypto
      .createHash('sha256')
      .update(tx.codeVerifier)
      .digest('base64url');
    expect(tx.codeChallenge).toBe(expectedChallenge);
    expect(tx.state.length).toBeGreaterThan(20);
  });

  it('validates handoff claims and rejects inactive account with 403 access_denied', () => {
    const now = Math.floor(Date.now() / 1000);
    const validPayload = {
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub: '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234',
      iat: now,
      exp: now + 60,
      jti: 'unique-jti-1234',
      typ: 'mysuka_sso',
      service_id: 'sukaketemu',
      profile: {
        email: 'rozin@student.uin-suka.ac.id',
        name: 'Rozin Gunagraha',
        role: 'MAHASISWA',
        status: 'active',
      },
    };
    expect(validateHandoffClaims(validPayload).sub).toBe(validPayload.sub);
    try {
      validateHandoffClaims({
        ...validPayload,
        profile: { ...validPayload.profile, status: 'inactive' },
      });
      expect.fail('Should throw SsoError');
    } catch (err) {
      expect(err).toBeInstanceOf(SsoError);
      expect((err as SsoError).statusCode).toBe(403);
      expect((err as SsoError).errorCode).toBe('access_denied');
    }
    expect(() => validateHandoffClaims({ ...validPayload, aud: 'siska' })).toThrow(SsoError);
    expect(() => validateHandoffClaims({ ...validPayload, iat: now + 120 })).toThrow(SsoError);
    expect(() => validateHandoffClaims({ ...validPayload, exp: now + 120 })).toThrow(SsoError);
    expect(validateWidgetClaims({ ...validPayload, typ: 'mysuka_widget' }).typ).toBe(
      'mysuka_widget'
    );
  });

  it('validates backchannel logout claims', () => {
    const now = Math.floor(Date.now() / 1000);
    const validLogout = {
      iss: 'https://mysuka.web.id',
      aud: 'sukaketemu',
      sub: '2b9f7e8a-5e4d-4a73-a87f-6b8c0d1f1234',
      iat: now,
      exp: now + 60,
      jti: 'logout-jti-1234',
      typ: 'mysuka_backchannel_logout',
    };
    expect(validateBackchannelLogoutClaims(validLogout).jti).toBe('logout-jti-1234');
    expect(() =>
      validateBackchannelLogoutClaims({ ...validLogout, typ: 'mysuka_sso' })
    ).toThrow(SsoError);
  });

  it('prevents open redirect on return_to', () => {
    expect(sanitizeInternalReturnTo('/sukaketemu/reports/1')).toBe('/sukaketemu/reports/1');
    expect(sanitizeInternalReturnTo('https://evil.com')).toBe('/sukaketemu/dashboard');
    expect(sanitizeInternalReturnTo('//evil.com')).toBe('/sukaketemu/dashboard');
    expect(sanitizeInternalReturnTo('/siska/dashboard')).toBe('/sukaketemu/dashboard');
  });

  it('enforces 30m idle timeout for mysuka only and 8h absolute lifetime for both', () => {
    const now = Math.floor(Date.now() / 1000);
    const ssoIdleExpired: LocalSession = {
      sid: 's1',
      userId: 'u1',
      mysukaUserId: 'sub1',
      role: Role.USER,
      authSource: AuthSource.mysuka,
      createdAt: now - 3600,
      lastActivityAt: now - 1801,
      lastIdpCheckAt: now,
    };
    const localIdleActive: LocalSession = {
      ...ssoIdleExpired,
      authSource: AuthSource.local,
      mysukaUserId: null,
    };
    const localAbsoluteExpired: LocalSession = {
      ...localIdleActive,
      createdAt: now - 8 * 3600 - 1,
      lastActivityAt: now,
    };
    expect(isSessionExpired(ssoIdleExpired)).toBe(true);
    expect(isSessionExpired(localIdleActive)).toBe(false);
    expect(isSessionExpired(localAbsoluteExpired)).toBe(true);
  });
});

describe('encryption & privacy utils', () => {
  beforeAll(() => {
    process.env.SECRET_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  it('encrypts and decrypts secret feature with lowercase normalization', () => {
    const encrypted = encryptSecretFeature('  Ada Stiker Kucing Biru  ');
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptSecretFeature(encrypted)).toBe('ada stiker kucing biru');
  });

  it('throws on malformed cipher payload', () => {
    expect(() => decryptSecretFeature('invalid-payload')).toThrow();
  });

  it('rejects non-hex 64-char encryption keys', () => {
    const prevKey = process.env.SECRET_ENCRYPTION_KEY;
    process.env.SECRET_ENCRYPTION_KEY = 'z'.repeat(64);
    try {
      expect(() => encryptSecretFeature('secret')).toThrow();
    } finally {
      process.env.SECRET_ENCRYPTION_KEY = prevKey;
    }
  });

  it('masks reporter names safely including edge cases', () => {
    expect(maskReporterName('Rozin Gunagraha')).toBe('R***n G*******a');
    expect(maskReporterName('Al  Bo')).toBe('A* B*');
    expect(maskReporterName('   ')).toBe('***');
  });
});

describe('Sharp visual masking (FR-05.1)', () => {
  it('converts image to blurred WebP for public and clean WebP for private', async () => {
    const raw = Buffer.alloc(100 * 100 * 3);
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const idx = (y * 100 + x) * 3;
        const val = (x + y) % 2 === 0 ? 255 : 0;
        raw[idx] = val;
        raw[idx + 1] = val;
        raw[idx + 2] = val;
      }
    }
    const pngBuffer = await sharp(raw, { raw: { width: 100, height: 100, channels: 3 } })
      .png()
      .toBuffer();
    const [publicWebp, privateWebp] = await Promise.all([
      maskImageForPublic(pngBuffer),
      normalizeOriginalImage(pngBuffer),
    ]);
    const pubMeta = await sharp(publicWebp).metadata();
    const privMeta = await sharp(privateWebp).metadata();
    expect(pubMeta.format).toBe('webp');
    expect(privMeta.format).toBe('webp');
    expect(publicWebp.equals(privateWebp)).toBe(false);
  });
});