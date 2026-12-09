import { Router, Request, Response } from 'express';
import multer from 'multer';
import { z, ZodError } from 'zod';
import {
  ClaimStatus,
  CustodyStatus,
  ItemCategory,
  ReportStatus,
  ReportType,
  Role,
  VectorStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import {
  authenticate,
  AuthRequest,
  authorizeRoles,
  optionalAuthenticate,
  rateLimit,
} from '../middlewares/auth.middleware';
import {
  deleteUploadedImages,
  getPrivateImageSignedUrl,
  maskImageForPublic,
  normalizeOriginalImage,
  uploadToPrivateBucket,
  uploadToPublicBucket,
} from '../lib/storage';
import { encryptSecretFeature } from '../utils/encryption';
import { maskReporterName } from '../utils/privacy';
import { requestMultimodalEmbedding } from '../lib/ai-client';
import { findTop5Matches, saveReportEmbedding } from '../lib/matching';

const router = Router();

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

class InvalidUploadError extends Error {}

// Konfigurasi Multer: simpan di memori dengan batas ketat 1.5 MB (NFR Payload Vercel)
const upload = multer({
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

function handleImageUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single('image')(req, res, (err) => (err ? reject(err) : resolve()));
  });
}

const createReportSchema = z.object({
  type: z.nativeEnum(ReportType),
  category: z.nativeEnum(ItemCategory),
  title: z.string().min(3, 'Judul minimal 3 karakter').max(120),
  description: z.string().max(1000).optional(),
  incidentTime: z.string().datetime().optional(),
  roomId: z.string().uuid('ID ruangan tidak valid'),

  // Khusus laporan temuan (FOUND - FR-02.1)
  custodyStatus: z.nativeEnum(CustodyStatus).optional(),
  custodyRoomId: z.string().uuid().optional(),
  finderContact: z.string().max(50).optional(),

  // Khusus laporan hilang (LOST - FR-02.2)
  secretFeatureQuestion: z.string().min(5).max(200).optional(),
  secretFeatureAnswer: z.string().min(2).max(200).optional(),

  // Opsional: user memilih menyamarkan foto publik (selalu aktif untuk DOKUMEN_KTM)
  isPrivacyBlur: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => v === true || v === 'true'),
});

const listReportsQuerySchema = z.object({
  type: z.nativeEnum(ReportType).optional(),
  category: z.nativeEnum(ItemCategory).optional(),
  status: z.nativeEnum(ReportStatus).optional(),
  custodyStatus: z.nativeEnum(CustodyStatus).optional(),
  buildingId: z.string().uuid().optional(),
  q: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  offset: z.coerce.number().int().min(0).default(0),
});

const updateReportSchema = z.object({
  title: z.string().min(3, 'Judul minimal 3 karakter').max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  category: z.nativeEnum(ItemCategory).optional(),
  roomId: z.string().uuid('ID ruangan tidak valid').optional(),
  custodyStatus: z.nativeEnum(CustodyStatus).optional(),
  custodyRoomId: z.string().uuid('ID ruangan penitipan tidak valid').nullable().optional(),
  finderContact: z.string().max(50).nullable().optional(),
  status: z.literal(ReportStatus.SELESAI).optional(),
});

function extractPublicStorageKey(publicImgUrl: string | null): string | null {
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

// 1. POST /reports — Pembuatan Laporan Temuan & Hilang
router.post(
  '/',
  authenticate,
  rateLimit({ bucket: 'create_report', max: 15, windowSec: 300 }),
  async (req: AuthRequest, res: Response) => {
    let uploadedPublicKey: string | null = null;
    let uploadedPrivateKey: string | null = null;
    try {
      // Jalankan multer di dalam try/catch agar LIMIT_FILE_SIZE & fileFilter mengembalikan 413/400 JSON
      await handleImageUpload(req, res);
      const parsed = createReportSchema.parse(req.body);
      const userId = req.user!.userId;

      // Validasi aturan bisnis berdasarkan tipe laporan (FR-02.1 vs FR-02.2)
      if (parsed.type === ReportType.FOUND) {
        if (!req.file) {
          return res.status(400).json({
            message: 'Foto barang wajib diunggah untuk laporan barang temuan',
          });
        }
        if (!parsed.custodyStatus) {
          return res.status(400).json({
            message: 'Status keberadaan barang (DITITIPKAN_POS / DIBAWA_PENEMU) wajib dipilih',
          });
        }
        if (
          parsed.custodyStatus === CustodyStatus.DITITIPKAN_POS &&
          !parsed.custodyRoomId
        ) {
          return res.status(400).json({
            message: 'Titik lokasi Pos Satpam penitipan wajib dipilih',
          });
        }
      }

      if (parsed.type === ReportType.LOST) {
        if (!parsed.secretFeatureQuestion || !parsed.secretFeatureAnswer) {
          return res.status(400).json({
            message: 'Pertanyaan dan jawaban Ciri Rahasia (Secret Feature) wajib diisi',
          });
        }
      }

      // Validasi keberadaan roomId dan custodyRoomId di master lokasi
      const room = await prisma.room.findUnique({ where: { id: parsed.roomId } });
      if (!room) {
        return res.status(404).json({ message: 'Titik ruangan tidak ditemukan' });
      }

      if (parsed.custodyRoomId) {
        const custodyRoom = await prisma.room.findUnique({
          where: { id: parsed.custodyRoomId },
        });
        if (!custodyRoom) {
          return res.status(404).json({ message: 'Titik lokasi penitipan tidak ditemukan' });
        }
        if (
          parsed.custodyStatus === CustodyStatus.DITITIPKAN_POS &&
          !custodyRoom.isSecurity
        ) {
          return res.status(400).json({
            message: 'Titik penitipan DITITIPKAN_POS harus berupa Pos Satpam',
          });
        }
      }

      // Pipeline Visual Masking UU PDP (FR-05.1): Blur publik hanya untuk kategori sensitif atau pilihan user
      let publicImgUrl: string | null = null;
      let privateImgUrl: string | null = null;
      let normalizedImageBuf: Buffer | null = null;

      if (req.file) {
        const shouldBlurPublic =
          parsed.category === ItemCategory.DOKUMEN_KTM || Boolean(parsed.isPrivacyBlur);
        let publicUploadBuf: Buffer;
        try {
          normalizedImageBuf = await normalizeOriginalImage(req.file.buffer);
          publicUploadBuf = shouldBlurPublic
            ? await maskImageForPublic(req.file.buffer)
            : normalizedImageBuf;
        } catch {
          throw new InvalidUploadError('File foto tidak valid atau rusak');
        }

        const [publicUpload, privateUpload] = await Promise.all([
          uploadToPublicBucket(publicUploadBuf, 'image/webp'),
          uploadToPrivateBucket(normalizedImageBuf, 'image/webp'),
        ]);
        uploadedPublicKey = publicUpload.key;
        uploadedPrivateKey = privateUpload.key;
        publicImgUrl = publicUpload.url;
        privateImgUrl = privateUpload.key;
      }

      // Enkripsi Secret Feature untuk laporan hilang
      const secretFeatureEncrypted =
        parsed.type === ReportType.LOST && parsed.secretFeatureAnswer
          ? encryptSecretFeature(parsed.secretFeatureAnswer)
          : null;

      // Simpan laporan ke PostgreSQL dengan status awal PENDING_VECTOR
      const report = await prisma.report.create({
        data: {
          type: parsed.type,
          category: parsed.category,
          title: parsed.title,
          description: parsed.description,
          incidentTime: parsed.incidentTime ? new Date(parsed.incidentTime) : new Date(),
          roomId: parsed.roomId,
          custodyStatus: parsed.custodyStatus ?? null,
          custodyRoomId: parsed.custodyRoomId ?? null,
          finderContact: parsed.finderContact ?? null,
          secretFeatureQuestion: parsed.secretFeatureQuestion ?? null,
          secretFeatureEncrypted,
          publicImgUrl,
          privateImgUrl,
          vectorStatus: VectorStatus.PENDING_VECTOR,
          userId,
        },
        include: {
          room: { include: { floor: { include: { building: true } } } },
          custodyRoom: { include: { floor: { include: { building: true } } } },
        },
      });

      // Laporan sudah tersimpan, jangan hapus file bucket jika langkah lanjutan gagal
      uploadedPublicKey = null;
      uploadedPrivateKey = null;

      // Panggil layanan AI HFS memakai buffer WebP tervalidasi tanpa EXIF (timeout ketat 6 detik)
      const textForAi = `${parsed.category} ${parsed.title} ${parsed.description ?? ''}`.trim();
      const imageBase64 = normalizedImageBuf ? normalizedImageBuf.toString('base64') : undefined;

      const aiResult = await requestMultimodalEmbedding({
        text: textForAi,
        imageBase64,
      });

      let finalVectorStatus: VectorStatus = VectorStatus.PENDING_VECTOR;
      let topMatches: Awaited<ReturnType<typeof findTop5Matches>> = [];

      if (aiResult) {
        await saveReportEmbedding(report.id, aiResult.embedding);
        finalVectorStatus = VectorStatus.COMPLETED;
        topMatches = await findTop5Matches(report.id);
      }

      // Kembalikan 201 tetap sukses meskipun aiResult null (Graceful Fallback FR-04.4)
      return res.status(201).json({
        message: 'Laporan berhasil disimpan',
        data: {
          id: report.id,
          type: report.type,
          category: report.category,
          title: report.title,
          custodyStatus: report.custodyStatus,
          publicImgUrl: report.publicImgUrl,
          vectorStatus: finalVectorStatus,
          location: report.room,
          custodyLocation: report.custodyRoom,
          createdAt: report.createdAt,
        },
        topMatches,
      });
    } catch (error) {
      if (uploadedPublicKey || uploadedPrivateKey) {
        await deleteUploadedImages(uploadedPublicKey, uploadedPrivateKey);
      }
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            message: 'Ukuran foto melebihi batas maksimal 1,5 MB',
          });
        }
        return res.status(400).json({ message: 'Upload foto tidak valid' });
      }
      if (error instanceof InvalidUploadError) {
        return res.status(400).json({ message: error.message });
      }
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input laporan tidak valid',
        });
      }
      console.error('[reports:create] Error:', error);
      return res.status(500).json({
        message: 'Gagal memproses laporan',
      });
    }
  }
);

// 2. GET /reports — Katalog Publik & Filter Lokasi (FR-01.3 & Location Discovery)
router.get('/', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const queryParsed = listReportsQuerySchema.safeParse(req.query);
    if (!queryParsed.success) {
      return res.status(400).json({
        message: 'Parameter filter tidak valid',
        error: queryParsed.error.issues[0]?.message,
      });
    }

    const { type, category, status, custodyStatus, buildingId, q, limit, offset } =
      queryParsed.data;

    if (
      type === ReportType.LOST &&
      req.user?.role !== Role.SATPAM &&
      req.user?.role !== Role.ADMIN
    ) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Hanya Satpam dan Admin yang dapat melihat daftar laporan kehilangan',
      });
    }

    const where = {
      ...(type ? { type } : {}),
      ...(category ? { category } : {}),
      status: status ?? { not: ReportStatus.SELESAI },
      ...(custodyStatus ? { custodyStatus } : {}),
      ...(buildingId ? { room: { floor: { buildingId } } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const reports = await prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      select: {
        id: true,
        type: true,
        category: true,
        title: true,
        description: true,
        incidentTime: true,
        custodyStatus: true,
        secretFeatureQuestion: true,
        publicImgUrl: true,
        status: true,
        vectorStatus: true,
        createdAt: true,
        user: { select: { name: true } },
        room: {
          select: {
            id: true,
            name: true,
            floor: {
              select: {
                number: true,
                building: { select: { id: true, code: true, name: true } },
              },
            },
          },
        },
        custodyRoom: {
          select: {
            id: true,
            name: true,
            isSecurity: true,
            floor: {
              select: {
                number: true,
                building: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    // Terapkan minimisasi identitas pelapor sesuai UU PDP (FR-01.3)
    const sanitized = reports.map(({ user, ...rest }) => ({
      ...rest,
      reporterAlias: maskReporterName(user.name),
    }));

    return res.status(200).json({ data: sanitized });
  } catch {
    return res.status(500).json({
      message: 'Gagal mengambil daftar laporan',
    });
  }
});

// 3. GET /reports/mine — Daftar laporan yang dibuat pengguna login
router.get('/mine', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const reports = await prisma.report.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        category: true,
        title: true,
        description: true,
        incidentTime: true,
        custodyStatus: true,
        secretFeatureQuestion: true,
        publicImgUrl: true,
        status: true,
        vectorStatus: true,
        createdAt: true,
        room: {
          select: {
            id: true,
            name: true,
            floor: {
              select: {
                number: true,
                building: { select: { id: true, code: true, name: true } },
              },
            },
          },
        },
        custodyRoom: {
          select: {
            id: true,
            name: true,
            isSecurity: true,
            floor: { select: { number: true, building: { select: { name: true } } } },
          },
        },
        _count: { select: { claims: true } },
      },
    });

    return res.status(200).json({ data: reports });
  } catch {
    return res.status(500).json({ message: 'Gagal memuat laporan Anda' });
  }
});

// 4. POST /reports/retry-pending-vectors (Khusus Admin — Fallback Recovery FR-04.4)
router.post(
  '/retry-pending-vectors',
  authenticate,
  authorizeRoles(Role.ADMIN),
  rateLimit({ bucket: 'retry_vectors', max: 5, windowSec: 300 }),
  async (_req: AuthRequest, res: Response) => {
    const pendingReports = await prisma.report.findMany({
      where: { vectorStatus: VectorStatus.PENDING_VECTOR },
      take: 10,
      orderBy: { createdAt: 'asc' },
    });

    let processed = 0;
    for (const item of pendingReports) {
      const textForAi = `${item.category} ${item.title} ${item.description ?? ''}`.trim();
      let imageBase64: string | undefined;
      if (item.publicImgUrl && /^https?:\/\//.test(item.publicImgUrl)) {
        try {
          const imgRes = await fetch(item.publicImgUrl, { signal: AbortSignal.timeout(3000) });
          if (imgRes.ok) {
            imageBase64 = Buffer.from(await imgRes.arrayBuffer()).toString('base64');
          }
        } catch {
          // Fallback ke teks saja jika gagal mengunduh gambar
        }
      }
      const aiResult = await requestMultimodalEmbedding({ text: textForAi, imageBase64 });
      if (aiResult) {
        await saveReportEmbedding(item.id, aiResult.embedding);
        processed++;
      }
    }

    return res.status(200).json({
      message: `Pemrosesan ulang selesai: ${processed}/${pendingReports.length} laporan terindeks`,
    });
  }
);

// 5. GET /reports/:id — Detail Laporan (Kontak penemu hanya dibuka jika terotorisasi / klaim VERIFIED)
router.get('/:id', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const reportId = String(req.params.id || '');
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: {
        user: { select: { id: true, name: true } },
        room: { include: { floor: { include: { building: true } } } },
        custodyRoom: { include: { floor: { include: { building: true } } } },
      },
    });

    if (!report) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan' });
    }

    let canViewSensitiveContact = false;
    if (req.user) {
      if (
        req.user.userId === report.userId ||
        req.user.role === Role.SATPAM ||
        req.user.role === Role.ADMIN
      ) {
        canViewSensitiveContact = true;
      } else {
        const verifiedClaim = await prisma.claim.findFirst({
          where: {
            reportId: report.id,
            claimantId: req.user.userId,
            status: { in: [ClaimStatus.VERIFIED, ClaimStatus.COMPLETED] },
          },
          select: { id: true },
        });
        canViewSensitiveContact = Boolean(verifiedClaim);
      }
    }

    return res.status(200).json({
      data: {
        id: report.id,
        type: report.type,
        category: report.category,
        title: report.title,
        description: report.description,
        incidentTime: report.incidentTime,
        custodyStatus: report.custodyStatus,
        finderContact: canViewSensitiveContact ? report.finderContact : null,
        secretFeatureQuestion: report.secretFeatureQuestion,
        publicImgUrl: report.publicImgUrl,
        status: report.status,
        vectorStatus: report.vectorStatus,
        reporterAlias: maskReporterName(report.user.name),
        isOwner: req.user ? req.user.userId === report.userId : false,
        location: report.room,
        custodyLocation: report.custodyRoom,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
      },
    });
  } catch {
    return res.status(500).json({ message: 'Gagal memuat detail laporan' });
  }
});

// 6. GET /reports/:id/matches — Rekomendasi Top-5 Matches (Khusus Pembuat Laporan / Satpam / Admin)
router.get(
  '/:id/matches',
  authenticate,
  rateLimit({ bucket: 'report_matches', max: 30, windowSec: 60 }),
  async (req: AuthRequest, res: Response) => {
    try {
      const idParsed = z.string().uuid().safeParse(req.params.id);
      if (!idParsed.success) {
        return res.status(400).json({ message: 'ID laporan tidak valid' });
      }
      const reportId = idParsed.data;
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true, userId: true },
    });

    if (!report) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan' });
    }

    const isAuthorized =
      report.userId === req.user!.userId ||
      req.user!.role === Role.SATPAM ||
      req.user!.role === Role.ADMIN;

    if (!isAuthorized) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak berwenang mengakses rekomendasi kecocokan laporan ini',
      });
    }

      const matches = await findTop5Matches(reportId);
      return res.status(200).json({ data: matches });
    } catch {
      return res.status(500).json({
        message: 'Gagal memuat rekomendasi kecocokan barang',
      });
    }
  }
);

// 7. GET /reports/:id/private-image — Signed URL Foto Asli (Berotorisasi UU PDP)
router.get(
  '/:id/private-image',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const reportId = String(req.params.id || '');
      const report = await prisma.report.findUnique({
        where: { id: reportId },
        select: { id: true, userId: true, privateImgUrl: true },
      });

      if (!report) {
        return res.status(404).json({ message: 'Laporan tidak ditemukan' });
      }
      if (!report.privateImgUrl) {
        return res.status(404).json({ message: 'Foto asli tidak tersedia' });
      }

      const isAuthorizedStaffOrOwner =
        report.userId === req.user!.userId ||
        req.user!.role === Role.SATPAM ||
        req.user!.role === Role.ADMIN;

      let hasVerifiedClaim = false;
      if (!isAuthorizedStaffOrOwner) {
        const claim = await prisma.claim.findFirst({
          where: {
            reportId: report.id,
            claimantId: req.user!.userId,
            status: { in: [ClaimStatus.VERIFIED, ClaimStatus.COMPLETED] },
          },
          select: { id: true },
        });
        hasVerifiedClaim = Boolean(claim);
      }

      if (!isAuthorizedStaffOrOwner && !hasVerifiedClaim) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Anda tidak berwenang mengakses foto asli barang.',
        });
      }

      const signedUrl = await getPrivateImageSignedUrl(report.privateImgUrl, 900);
      return res.status(200).json({ signedUrl, expiresInSeconds: 900 });
    } catch {
      return res.status(500).json({
        message: 'Gagal membuat akses foto privat',
      });
    }
  }
);

// 8. PATCH /reports/:id — Edit atau Tutup Laporan ke SELESAI (Pemilik / Admin)
router.patch('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const reportId = String(req.params.id || '');
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        userId: true,
        type: true,
        status: true,
        title: true,
        description: true,
        category: true,
        roomId: true,
        custodyStatus: true,
        custodyRoomId: true,
        finderContact: true,
      },
    });

    if (!report) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan' });
    }

    if (report.userId !== req.user!.userId && req.user!.role !== Role.ADMIN) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak berwenang mengubah laporan ini',
      });
    }

    if (report.status === ReportStatus.SELESAI) {
      return res.status(409).json({
        message: 'Laporan yang sudah selesai tidak dapat diubah',
      });
    }

    const parsed = updateReportSchema.parse(req.body);

    if (parsed.status === ReportStatus.SELESAI && report.type === ReportType.FOUND) {
      const verifiedClaim = await prisma.claim.findFirst({
        where: {
          reportId: report.id,
          status: ClaimStatus.VERIFIED,
        },
        select: { id: true },
      });
      if (verifiedClaim) {
        return res.status(409).json({
          message:
            'Laporan dengan klaim terverifikasi harus diselesaikan melalui verifikasi OTP serah terima',
        });
      }
    }

    if (parsed.roomId) {
      const room = await prisma.room.findUnique({ where: { id: parsed.roomId } });
      if (!room) {
        return res.status(404).json({ message: 'Titik ruangan tidak ditemukan' });
      }
    }

    const nextCustodyStatus = parsed.custodyStatus ?? report.custodyStatus;
    if (parsed.custodyRoomId) {
      const custodyRoom = await prisma.room.findUnique({
        where: { id: parsed.custodyRoomId },
      });
      if (!custodyRoom) {
        return res.status(404).json({ message: 'Titik lokasi penitipan tidak ditemukan' });
      }
      if (
        nextCustodyStatus === CustodyStatus.DITITIPKAN_POS &&
        !custodyRoom.isSecurity
      ) {
        return res.status(400).json({
          message: 'Titik penitipan DITITIPKAN_POS harus berupa Pos Satpam',
        });
      }
    }

    const textFieldsChanged =
      (parsed.title !== undefined && parsed.title !== report.title) ||
      (parsed.description !== undefined && parsed.description !== report.description) ||
      (parsed.category !== undefined && parsed.category !== report.category);

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: {
        ...(parsed.title !== undefined ? { title: parsed.title } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.category !== undefined ? { category: parsed.category } : {}),
        ...(parsed.roomId !== undefined ? { roomId: parsed.roomId } : {}),
        ...(parsed.custodyStatus !== undefined ? { custodyStatus: parsed.custodyStatus } : {}),
        ...(parsed.custodyRoomId !== undefined ? { custodyRoomId: parsed.custodyRoomId } : {}),
        ...(parsed.finderContact !== undefined ? { finderContact: parsed.finderContact } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(textFieldsChanged ? { vectorStatus: VectorStatus.PENDING_VECTOR } : {}),
      },
      select: {
        id: true,
        type: true,
        category: true,
        title: true,
        description: true,
        custodyStatus: true,
        custodyRoomId: true,
        finderContact: true,
        status: true,
        vectorStatus: true,
        roomId: true,
        updatedAt: true,
      },
    });

    return res.status(200).json({
      message: 'Laporan berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        message: error.issues[0]?.message || 'Input pembaruan laporan tidak valid',
      });
    }
    return res.status(500).json({
      message: 'Gagal memperbarui laporan',
    });
  }
});

// 9. DELETE /reports/:id — Hapus Laporan (Pemilik / Admin, dilarang jika ada klaim VERIFIED/COMPLETED)
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const reportId = String(req.params.id || '');
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        userId: true,
        publicImgUrl: true,
        privateImgUrl: true,
      },
    });

    if (!report) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan' });
    }

    if (report.userId !== req.user!.userId && req.user!.role !== Role.ADMIN) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak berwenang menghapus laporan ini',
      });
    }

    const protectedClaim = await prisma.claim.findFirst({
      where: {
        reportId: report.id,
        status: { in: [ClaimStatus.VERIFIED, ClaimStatus.COMPLETED] },
      },
      select: { id: true },
    });

    if (protectedClaim) {
      return res.status(409).json({
        message: 'Laporan yang sudah memiliki klaim terverifikasi/selesai tidak dapat dihapus',
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.claim.deleteMany({ where: { reportId: report.id } });
      await tx.report.delete({ where: { id: report.id } });
    });

    const publicKey = extractPublicStorageKey(report.publicImgUrl);
    if (publicKey || report.privateImgUrl) {
      await deleteUploadedImages(publicKey, report.privateImgUrl);
    }

    return res.status(200).json({
      message: 'Laporan berhasil dihapus',
    });
  } catch {
    return res.status(500).json({
      message: 'Gagal menghapus laporan',
    });
  }
});

export default router;
