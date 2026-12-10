import { Request, Response } from 'express';
import multer from 'multer';

export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export class InvalidUploadError extends Error {}

// Konfigurasi Multer: simpan di memori dengan batas ketat 1.5 MB (NFR Payload Vercel)
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 1.5 * 1024 * 1024, // 1.5 MB
  },
  fileFilter: (_req, file, cb) => {
    // Tolak SVG/format lain agar tidak diproses parser XML/raster
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      return cb(new InvalidUploadError('Format foto harus JPG, PNG, atau WebP'));
    }
    cb(null, true);
  },
});

export function handleImageUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single('image')(req, res, (err) => (err ? reject(err) : resolve()));
  });
}

export function extractPublicStorageKey(publicImgUrl: string | null): string | null {
  if (!publicImgUrl) return null;
  if (!publicImgUrl.startsWith('http://') && !publicImgUrl.startsWith('https://')) {
    return publicImgUrl;
  }
  const bucket = process.env.SUPABASE_PUBLIC_BUCKET;
  if (bucket) {
    const marker = `/${bucket}/`;
    const idx = publicImgUrl.indexOf(marker);
    if (idx !== -1) {
      return publicImgUrl.slice(idx + marker.length).split('?')[0] || null;
    }
  }
  const match = publicImgUrl.match(/\/object\/public\/[^/]+\/(.+?)(?:\?.*)?$/);
  return match?.[1] ?? null;
}
