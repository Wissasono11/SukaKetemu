import { describe, it, expect, beforeAll } from 'vitest';
import sharp from 'sharp';
import { encryptSecretFeature, decryptSecretFeature } from '../src/utils/encryption';
import { maskReporterName } from '../src/utils/privacy';
import { maskImageForPublic, normalizeOriginalImage } from '../src/lib/storage';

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
    // Buat gambar PNG 100x100 dengan pola kontras agar blur terlihat berbeda dari asli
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
