import { createClient } from '@supabase/supabase-js';
import { maskImageForPublic, normalizeOriginalImage } from '../src/lib/storage';

export type SeedImageTheme =
  | 'tumbler'
  | 'charger'
  | 'tws'
  | 'ktm'
  | 'wallet'
  | 'mukena'
  | 'glasses'
  | 'keychain';

const UNSPLASH_URLS: Record<SeedImageTheme, string> = {
  tumbler:
    'https://images.unsplash.com/photo-1602143407151-7111542de6e8?q=75&w=600&auto=format&fit=crop',
  charger:
    'https://images.unsplash.com/photo-1636015856875-00ce4b89433d?q=75&w=600&auto=format&fit=crop',
  tws: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?q=75&w=600&auto=format&fit=crop',
  ktm: 'https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?q=75&w=600&auto=format&fit=crop',
  wallet:
    'https://images.unsplash.com/photo-1627123424574-724758594e93?q=75&w=600&auto=format&fit=crop',
  mukena:
    'https://images.unsplash.com/photo-1584286595398-a59f21d313f5?q=75&w=600&auto=format&fit=crop',
  glasses:
    'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?q=75&w=600&auto=format&fit=crop',
  keychain:
    'https://images.unsplash.com/photo-1633818807431-14d29e583bcb?q=75&w=600&auto=format&fit=crop',
};

export async function ensureSeedImages(
  reportId: string,
  theme: SeedImageTheme
): Promise<{ publicImgUrl: string | null; privateImgUrl: string | null }> {
  const unsplashUrl = UNSPLASH_URLS[theme];
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicBucket = process.env.SUPABASE_PUBLIC_BUCKET;
  const privateBucket = process.env.SUPABASE_PRIVATE_BUCKET;

  if (!supabaseUrl || !serviceKey || !publicBucket || !privateBucket) {
    return { publicImgUrl: unsplashUrl, privateImgUrl: null };
  }

  try {
    const res = await fetch(unsplashUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const rawBuffer = Buffer.from(await res.arrayBuffer());

    const originalPrivateBuf = await normalizeOriginalImage(rawBuffer);
    const publicUploadBuf =
      theme === 'ktm' ? await maskImageForPublic(rawBuffer) : originalPrivateBuf;

    const supabase = createClient(supabaseUrl, serviceKey);
    const objectKey = `seed/${reportId}.webp`;

    const [pubRes, privRes] = await Promise.all([
      supabase.storage
        .from(publicBucket)
        .upload(objectKey, publicUploadBuf, { contentType: 'image/webp', upsert: true }),
      supabase.storage
        .from(privateBucket)
        .upload(objectKey, originalPrivateBuf, { contentType: 'image/webp', upsert: true }),
    ]);

    if (pubRes.error || privRes.error) {
      throw new Error(pubRes.error?.message || privRes.error?.message);
    }

    const { data } = supabase.storage.from(publicBucket).getPublicUrl(objectKey);
    return {
      publicImgUrl: data.publicUrl,
      privateImgUrl: objectKey,
    };
  } catch (err) {
    console.warn(
      `[seed-images] Gagal proses/unggah Unsplash untuk ${reportId}, fallback ke URL langsung:`,
      err instanceof Error ? err.message : err
    );
    return { publicImgUrl: unsplashUrl, privateImgUrl: null };
  }
}
