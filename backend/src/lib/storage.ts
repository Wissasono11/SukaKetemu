import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import sharp from 'sharp';

let cachedSupabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (!cachedSupabase) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib dikonfigurasi');
    }
    cachedSupabase = createClient(url, key);
  }
  return cachedSupabase;
}

export interface UploadResult {
  key: string;
  url: string;
}

/**
 * Visual Masking UU PDP (FR-05.1):
 * Mengonversi ke WebP terkompresi dan menerapkan Gaussian Blur agar data sensitif (KTM/KTP) tersamarkan.
 */
export async function maskImageForPublic(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .blur(18)
    .webp({ quality: 80 })
    .toBuffer();
}

/**
 * Mengonversi foto asli ke WebP (menghapus metadata EXIF) untuk penyimpanan privat.
 */
export async function normalizeOriginalImage(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
}

/**
 * Mengunggah foto hasil blur ke bucket publik (sukaketemu-public)
 */
export async function uploadToPublicBucket(
  buffer: Buffer,
  contentType = 'image/webp',
  folder = 'reports'
): Promise<UploadResult> {
  const supabase = getSupabaseClient();
  const key = `${folder}/${randomUUID()}.webp`;
  const bucket = process.env.SUPABASE_PUBLIC_BUCKET!;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(key, buffer, { contentType, upsert: false });

  if (error) {
    throw new Error(`Gagal unggah ke bucket publik: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(key);

  return {
    key,
    url: data.publicUrl,
  };
}

/**
 * Mengunggah foto asli ke bucket privat (sukaketemu-private)
 */
export async function uploadToPrivateBucket(
  buffer: Buffer,
  contentType = 'image/webp',
  folder = 'originals'
): Promise<UploadResult> {
  const supabase = getSupabaseClient();
  const key = `${folder}/${randomUUID()}.webp`;
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET!;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(key, buffer, { contentType, upsert: false });

  if (error) {
    throw new Error(`Gagal unggah ke bucket privat: ${error.message}`);
  }

  return {
    key,
    url: key, // Simpan path file di database; akses hanya via Signed URL
  };
}

/**
 * Menghasilkan Signed URL sementara (berlaku 15 menit) untuk verifikasi foto asli
 */
export async function getPrivateImageSignedUrl(
  objectKey: string,
  expiresInSeconds = 900
): Promise<string> {
  const supabase = getSupabaseClient();
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET!;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectKey, expiresInSeconds);

  if (error || !data) {
    throw new Error(`Gagal membuat Signed URL: ${error?.message}`);
  }

  return data.signedUrl;
}

export async function deleteUploadedImages(
  publicKey?: string | null,
  privateKey?: string | null
): Promise<void> {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const supabase = getSupabaseClient();
    const tasks: Promise<unknown>[] = [];
    if (publicKey && process.env.SUPABASE_PUBLIC_BUCKET) {
      tasks.push(supabase.storage.from(process.env.SUPABASE_PUBLIC_BUCKET).remove([publicKey]));
    }
    if (privateKey && process.env.SUPABASE_PRIVATE_BUCKET) {
      tasks.push(supabase.storage.from(process.env.SUPABASE_PRIVATE_BUCKET).remove([privateKey]));
    }
    await Promise.allSettled(tasks);
  } catch {
    // Abaikan kegagalan cleanup agar error utama tetap dikembalikan dengan benar
  }
}
