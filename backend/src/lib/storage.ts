import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface UploadResult {
  key: string;
  url: string;
}

/**
 * Mengunggah foto hasil blur ke bucket publik (sukaketemu-public)
 */
export async function uploadToPublicBucket(
  buffer: Buffer,
  contentType = 'image/webp',
  folder = 'reports'
): Promise<UploadResult> {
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
 * Mengunggah foto asli ke bucket privat (sukaketemu-private)[cite: 1, 2]
 */
export async function uploadToPrivateBucket(
  buffer: Buffer,
  contentType = 'image/webp',
  folder = 'originals'
): Promise<UploadResult> {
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
  const bucket = process.env.SUPABASE_PRIVATE_BUCKET!;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectKey, expiresInSeconds);

  if (error || !data) {
    throw new Error(`Gagal membuat Signed URL: ${error?.message}`);
  }

  return data.signedUrl;
}