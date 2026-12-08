import crypto from 'crypto';
import { describe, it, expect, beforeAll } from 'vitest';
import { AuthSource, Role } from '@prisma/client';
import {
  generatePkceTransaction,
  SsoError,
  validateBackchannelLogoutClaims,
  validateHandoffClaims,
  validateWidgetClaims,
} from '../src/lib/mysuka-sso';
import { isSessionExpired, LocalSession } from '../src/lib/session';
import { sanitizeInternalReturnTo } from '../src/routes/auth.routes';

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

    expect(() =>
      validateHandoffClaims({ ...validPayload, aud: 'siska' })
    ).toThrow(SsoError);

    expect(() =>
      validateHandoffClaims({ ...validPayload, iat: now + 120 })
    ).toThrow(SsoError);

    expect(() =>
      validateHandoffClaims({ ...validPayload, exp: now + 120 })
    ).toThrow(SsoError);

    expect(
      validateWidgetClaims({ ...validPayload, typ: 'mysuka_widget' }).typ
    ).toBe('mysuka_widget');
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
