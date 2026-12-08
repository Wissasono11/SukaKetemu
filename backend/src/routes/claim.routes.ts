import crypto from 'crypto';
import { Router, Response } from 'express';
import { z, ZodError } from 'zod';
import { ClaimStatus, CustodyStatus, ReportStatus, ReportType, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { redis, REDIS_KEYS } from '../lib/redis';
import { authenticate, AuthRequest, authorizeRoles, rateLimit } from '../middlewares/auth.middleware';

const router = Router();
const OTP_TTL_SEC = 5 * 60; // 5 menit (FR-05.3)

interface StoredOtpTicket {
  otp: string;
  qrTicketToken: string;
  reportId: string;
  claimantId: string;
}

function safeCompareOtp(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function generateHandoverTicketValues() {
  return {
    qrTicketToken: `SKT-TKT-${crypto.randomBytes(16).toString('base64url')}`,
    otp: String(crypto.randomInt(100000, 1000000)),
  };
}

async function storeHandoverTicket(
  claimId: string,
  reportId: string,
  claimantId: string,
  ticket = generateHandoverTicketValues()
) {
  const payload: StoredOtpTicket = {
    otp: ticket.otp,
    qrTicketToken: ticket.qrTicketToken,
    reportId,
    claimantId,
  };

  await redis.set(REDIS_KEYS.otp(claimId), payload, { ex: OTP_TTL_SEC });
  await redis.del(REDIS_KEYS.otpFail(claimId));
  return { ...ticket, expiresInSeconds: OTP_TTL_SEC };
}

// 1. POST /reports/:reportId/claims — Mengajukan klaim dengan deskripsi ciri khas (FR-05.2)
const createClaimSchema = z.object({
  challengeAnswer: z
    .string()
    .trim()
    .min(5, 'Deskripsi ciri khas minimal 5 karakter')
    .max(500),
});

router.post(
  '/reports/:reportId/claims',
  authenticate,
  rateLimit({ bucket: 'create_claim', max: 20, windowSec: 300 }),
  async (req: AuthRequest, res: Response) => {
    try {
      const reportId = String(req.params.reportId || '');
      const { challengeAnswer } = createClaimSchema.parse(req.body);
      const claimantId = req.user!.userId;

      const report = await prisma.report.findUnique({
        where: { id: reportId },
        select: { id: true, userId: true, type: true, status: true },
      });

      if (!report) {
        return res.status(404).json({ message: 'Laporan tidak ditemukan' });
      }
      if (report.type !== ReportType.FOUND) {
        return res.status(400).json({ message: 'Klaim hanya dapat diajukan untuk laporan barang temuan' });
      }
      if (report.userId === claimantId) {
        return res.status(400).json({ message: 'Anda tidak dapat mengklaim laporan Anda sendiri' });
      }
      if (
        report.status === ReportStatus.SELESAI ||
        report.status === ReportStatus.READY_FOR_HANDOVER
      ) {
        return res.status(409).json({
          message: 'Barang ini sudah dalam tahap serah terima atau telah selesai',
        });
      }

      const duplicate = await prisma.claim.findFirst({
        where: {
          reportId,
          claimantId,
          status: { in: [ClaimStatus.PENDING, ClaimStatus.VERIFIED] },
        },
      });
      if (duplicate) {
        return res.status(409).json({
          message: 'Anda sudah memiliki pengajuan klaim aktif untuk barang ini',
        });
      }

      const claim = await prisma.$transaction(async (db) => {
        const created = await db.claim.create({
          data: {
            reportId,
            claimantId,
            challengeAnswer,
            status: ClaimStatus.PENDING,
          },
        });

        if (report.status === ReportStatus.OPEN) {
          await db.report.update({
            where: { id: reportId },
            data: { status: ReportStatus.IN_VERIFICATION },
          });
        }

        return created;
      });

      return res.status(201).json({
        message: 'Klaim berhasil diajukan dan menunggu verifikasi Penemu/Satpam',
        data: claim,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input klaim tidak valid',
        });
      }
      console.error('[claims:create] Error:', error);
      return res.status(500).json({
        message: 'Gagal mengajukan klaim',
      });
    }
  }
);

// 2. GET /claims/mine — Daftar klaim milik pemohon
router.get('/claims/mine', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const claims = await prisma.claim.findMany({
      where: { claimantId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
      include: {
        report: {
          select: {
            id: true,
            title: true,
            type: true,
            category: true,
            custodyStatus: true,
            finderContact: true,
            publicImgUrl: true,
            status: true,
            room: {
              select: {
                name: true,
                floor: { select: { number: true, building: { select: { name: true } } } },
              },
            },
            custodyRoom: {
              select: {
                name: true,
                isSecurity: true,
                floor: { select: { number: true, building: { select: { name: true } } } },
              },
            },
          },
        },
      },
    });

    const sanitized = claims.map((claim) => {
      const canSeeContact =
        claim.status === ClaimStatus.VERIFIED || claim.status === ClaimStatus.COMPLETED;
      return {
        ...claim,
        report: {
          ...claim.report,
          finderContact: canSeeContact ? claim.report.finderContact : null,
        },
      };
    });

    return res.status(200).json({ data: sanitized });
  } catch {
    return res.status(500).json({ message: 'Gagal memuat daftar klaim Anda' });
  }
});

// 2b. GET /claims/pos-queue — Antrean klaim aktif barang DITITIPKAN_POS (Khusus Satpam & Admin)
const posQueueQuerySchema = z.object({
  status: z.enum(['PENDING', 'VERIFIED']).optional(),
  roomId: z.string().uuid().optional(),
});

router.get(
  '/claims/pos-queue',
  authenticate,
  authorizeRoles(Role.SATPAM, Role.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = posQueueQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Parameter filter antrean pos tidak valid' });
      }

      const { status, roomId } = parsed.data;
      const rows = await prisma.claim.findMany({
        where: {
          status: status ? (status as ClaimStatus) : { in: [ClaimStatus.PENDING, ClaimStatus.VERIFIED] },
          report: {
            type: ReportType.FOUND,
            custodyStatus: CustodyStatus.DITITIPKAN_POS,
            status: { not: ReportStatus.SELESAI },
            ...(roomId ? { custodyRoomId: roomId } : {}),
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 100,
        select: {
          id: true,
          status: true,
          challengeAnswer: true,
          createdAt: true,
          claimant: {
            select: { id: true, name: true, nimNip: true },
          },
          report: {
            select: {
              id: true,
              title: true,
              category: true,
              publicImgUrl: true,
              privateImgUrl: true,
              status: true,
              createdAt: true,
              custodyRoom: {
                select: {
                  id: true,
                  name: true,
                  floor: { select: { number: true, building: { select: { name: true } } } },
                },
              },
            },
          },
        },
      });

      const data = rows.map(({ report, ...rest }) => ({
        ...rest,
        report: {
          id: report.id,
          title: report.title,
          category: report.category,
          publicImgUrl: report.publicImgUrl,
          hasPrivateImage: Boolean(report.privateImgUrl),
          status: report.status,
          createdAt: report.createdAt,
          custodyRoom: report.custodyRoom,
        },
      }));

      return res.status(200).json({ data });
    } catch (error) {
      console.error('[claims:pos-queue] Error:', error);
      return res.status(500).json({ message: 'Gagal memuat antrean Pos Satpam' });
    }
  }
);

// 3. GET /reports/:reportId/claims — Daftar klaim masuk (Khusus Penemu pembuat laporan, Satpam, atau Admin)
router.get(
  '/reports/:reportId/claims',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const reportId = String(req.params.reportId || '');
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
          message: 'Anda tidak berwenang melihat daftar klaim laporan ini',
        });
      }

      const claims = await prisma.claim.findMany({
        where: { reportId },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          challengeAnswer: true,
          status: true,
          createdAt: true,
          handedOverAt: true,
          claimant: {
            select: { id: true, name: true, nimNip: true },
          },
        },
      });

      return res.status(200).json({ data: claims });
    } catch {
      return res.status(500).json({ message: 'Gagal memuat klaim laporan' });
    }
  }
);

// 4. PATCH /claims/:id/verify — Verifikasi manual ciri khas oleh Penemu/Satpam -> terbitkan QR + OTP 5 menit
const verifyClaimSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
});

router.patch(
  '/claims/:id/verify',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const claimId = String(req.params.id || '');
      const { decision } = verifyClaimSchema.parse(req.body);

      const claim = await prisma.claim.findUnique({
        where: { id: claimId },
        include: {
          report: {
            select: { id: true, userId: true, status: true, custodyStatus: true },
          },
        },
      });

      if (!claim) {
        return res.status(404).json({ message: 'Klaim tidak ditemukan' });
      }
      if (claim.claimantId === req.user!.userId) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Pemohon klaim tidak dapat memverifikasi klaim miliknya sendiri',
        });
      }

      const isAuthorized =
        claim.report.userId === req.user!.userId ||
        req.user!.role === Role.SATPAM ||
        req.user!.role === Role.ADMIN;

      if (!isAuthorized) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Hanya penemu barang atau petugas Pos Satpam/Admin yang dapat memverifikasi klaim',
        });
      }

      if (claim.status !== ClaimStatus.PENDING) {
        return res.status(409).json({
          message: `Klaim tidak dapat diverifikasi karena berstatus ${claim.status}`,
        });
      }

      if (decision === 'REJECT') {
        const updated = await prisma.$transaction(async (db) => {
          const rejected = await db.claim.update({
            where: { id: claim.id },
            data: { status: ClaimStatus.REJECTED },
          });

          const activeRemaining = await db.claim.count({
            where: {
              reportId: claim.reportId,
              status: { in: [ClaimStatus.PENDING, ClaimStatus.VERIFIED] },
            },
          });

          if (activeRemaining === 0 && claim.report.status === ReportStatus.IN_VERIFICATION) {
            await db.report.update({
              where: { id: claim.reportId },
              data: { status: ReportStatus.OPEN },
            });
          }

          return rejected;
        });

        return res.status(200).json({
          message: 'Klaim ditolak',
          data: updated,
        });
      }

      // APPROVE -> cek & kunci status atomik di dalam transaksi DB untuk mencegah TOCTOU
      const ticketValues = generateHandoverTicketValues();

      const updatedClaim = await prisma.$transaction(async (db) => {
        const existingVerified = await db.claim.findFirst({
          where: {
            reportId: claim.reportId,
            status: ClaimStatus.VERIFIED,
          },
        });
        if (existingVerified) {
          throw new Error('ALREADY_VERIFIED');
        }

        const verified = await db.claim.update({
          where: { id: claim.id, status: ClaimStatus.PENDING },
          data: {
            status: ClaimStatus.VERIFIED,
            qrTicketToken: ticketValues.qrTicketToken,
          },
        });

        // Tolak klaim pending lain pada laporan yang sama
        await db.claim.updateMany({
          where: {
            reportId: claim.reportId,
            id: { not: claim.id },
            status: ClaimStatus.PENDING,
          },
          data: { status: ClaimStatus.REJECTED },
        });

        await db.report.update({
          where: { id: claim.reportId },
          data: { status: ReportStatus.READY_FOR_HANDOVER },
        });

        return verified;
      });

      await storeHandoverTicket(claim.id, claim.reportId, claim.claimantId, ticketValues);

      return res.status(200).json({
        message: 'Klaim disetujui. Tiket QR dan OTP 6-digit (5 menit) telah diterbitkan untuk pemohon.',
        data: updatedClaim,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'ALREADY_VERIFIED') {
        return res.status(409).json({
          message: 'Laporan ini sudah memiliki klaim terverifikasi yang menunggu serah terima',
        });
      }
      return res.status(400).json({
        message: 'Gagal memverifikasi klaim',
      });
    }
  }
);

// 5. GET /claims/:id/ticket — Pemohon mengambil Kode QR + OTP 6-digit aktif (FR-05.3)
router.get('/claims/:id/ticket', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const claimId = String(req.params.id || '');
    const claim = await prisma.claim.findUnique({
      where: { id: claimId },
      select: {
        id: true,
        claimantId: true,
        status: true,
        qrTicketToken: true,
      },
    });

    if (!claim) {
      return res.status(404).json({ message: 'Klaim tidak ditemukan' });
    }
    if (claim.claimantId !== req.user!.userId) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Hanya pemohon klaim yang dapat melihat tiket QR & OTP ini',
      });
    }
    if (claim.status !== ClaimStatus.VERIFIED) {
      return res.status(400).json({
        message: 'Tiket serah terima hanya tersedia untuk klaim berstatus VERIFIED',
      });
    }

    const key = REDIS_KEYS.otp(claim.id);
    const [stored, ttl] = await Promise.all([
      redis.get<StoredOtpTicket>(key),
      redis.ttl(key),
    ]);

    return res.status(200).json({
      claimId: claim.id,
      qrTicketToken: stored?.qrTicketToken ?? claim.qrTicketToken,
      otp: stored?.otp ?? null,
      expiresInSeconds: ttl > 0 ? ttl : 0,
      expired: !stored,
    });
  } catch {
    return res.status(500).json({ message: 'Gagal memuat tiket serah terima' });
  }
});

// 6. POST /claims/:id/otp/refresh — Pemohon membuat ulang OTP 6-digit jika 5 menit habis
router.post(
  '/claims/:id/otp/refresh',
  authenticate,
  rateLimit({ bucket: 'otp_refresh', max: 10, windowSec: 300, failClosed: true }),
  async (req: AuthRequest, res: Response) => {
    try {
      const claimId = String(req.params.id || '');
      const claim = await prisma.claim.findUnique({
        where: { id: claimId },
        select: { id: true, reportId: true, claimantId: true, status: true },
      });

      if (!claim) {
        return res.status(404).json({ message: 'Klaim tidak ditemukan' });
      }
      if (claim.claimantId === req.user!.userId) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Pemohon klaim tidak dapat memverifikasi klaim miliknya sendiri',
        });
      }
      if (claim.claimantId !== req.user!.userId) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Hanya pemohon klaim yang dapat memperbarui OTP tiket ini',
        });
      }
      if (claim.status !== ClaimStatus.VERIFIED) {
        return res.status(400).json({
          message: 'OTP hanya dapat diperbarui untuk klaim berstatus VERIFIED',
        });
      }

      const ticket = await storeHandoverTicket(claim.id, claim.reportId, claim.claimantId);
      await prisma.claim.update({
        where: { id: claim.id },
        data: { qrTicketToken: ticket.qrTicketToken },
      });

      return res.status(200).json({
        message: 'Tiket QR & OTP 6-digit baru berlaku selama 5 menit',
        ...ticket,
      });
    } catch {
      return res.status(500).json({ message: 'Gagal memperbarui tiket OTP' });
    }
  }
);

// 7. POST /claims/handover/verify — Scan QR & verifikasi OTP 6-digit oleh Satpam/Penemu -> SELESAI
const handoverVerifySchema = z
  .object({
    qrTicketToken: z.string().min(6).optional(),
    claimId: z.string().uuid().optional(),
    otp: z.string().regex(/^\d{6}$/, 'OTP harus 6 digit angka'),
  })
  .refine((data) => Boolean(data.qrTicketToken || data.claimId), {
    message: 'qrTicketToken atau claimId wajib disertakan',
  });

router.post(
  '/claims/handover/verify',
  authenticate,
  rateLimit({ bucket: 'handover_verify', max: 20, windowSec: 300, failClosed: true }),
  async (req: AuthRequest, res: Response) => {
    try {
      const { qrTicketToken, claimId, otp } = handoverVerifySchema.parse(req.body);

      const claim = await prisma.claim.findFirst({
        where: qrTicketToken ? { qrTicketToken } : { id: claimId },
        include: {
          report: {
            select: { id: true, userId: true, status: true, custodyStatus: true },
          },
        },
      });

      if (!claim) {
        return res.status(404).json({ message: 'Tiket klaim tidak ditemukan' });
      }
      if (claim.claimantId === req.user!.userId) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Pemohon klaim tidak dapat memverifikasi serah terima sendiri',
        });
      }
      if (claim.status !== ClaimStatus.VERIFIED || claim.report.status === ReportStatus.SELESAI) {
        return res.status(409).json({
          message: 'Tiket tidak aktif atau serah terima barang sudah selesai',
        });
      }

      // Otorisasi verifikator serah terima (FR-05.3):
      // Jika DITITIPKAN_POS -> SATPAM / ADMIN; jika DIBAWA_PENEMU -> Penemu (report.userId) / SATPAM / ADMIN
      const isStaff = req.user!.role === Role.SATPAM || req.user!.role === Role.ADMIN;
      const isFinder = claim.report.userId === req.user!.userId;
      const isAuthorizedVerifier =
        claim.report.custodyStatus === CustodyStatus.DITITIPKAN_POS
          ? isStaff
          : isStaff || isFinder;

      if (!isAuthorizedVerifier) {
        return res.status(403).json({
          error: 'access_denied',
          message: 'Anda tidak berwenang memvalidasi serah terima barang ini',
        });
      }

      const otpKey = REDIS_KEYS.otp(claim.id);
      const stored = await redis.get<StoredOtpTicket>(otpKey);
      if (!stored) {
        return res.status(400).json({
          message: 'Kode OTP sudah kedaluwarsa (melebihi 5 menit). Minta pemohon memuat ulang tiket.',
        });
      }

      if (qrTicketToken && !safeCompareOtp(stored.qrTicketToken, qrTicketToken)) {
        return res.status(400).json({ message: 'Token QR tidak cocok dengan sesi OTP aktif' });
      }
      const failKey = REDIS_KEYS.otpFail(claim.id);
      if (!safeCompareOtp(stored.otp, otp)) {
        const failCount = await redis.incr(failKey);
        if (failCount === 1) {
          await redis.expire(failKey, OTP_TTL_SEC);
        }
        if (failCount >= 5) {
          await Promise.all([redis.del(otpKey), redis.del(failKey)]);
          return res.status(400).json({
            message: 'Terlalu banyak percobaan OTP salah. Minta pemohon memperbarui tiket OTP.',
          });
        }
        return res.status(400).json({ message: 'Kode OTP 6-digit salah' });
      }

      // Hapus OTP & counter gagal segera (one-time use) sebelum finalisasi transaksi DB
      await Promise.all([redis.del(otpKey), redis.del(failKey)]);

      const completed = await prisma.$transaction(async (db) => {
        const updatedClaim = await db.claim.update({
          where: { id: claim.id },
          data: {
            status: ClaimStatus.COMPLETED,
            verifiedById: req.user!.userId,
            handedOverAt: new Date(),
          },
        });

        await db.report.update({
          where: { id: claim.reportId },
          data: { status: ReportStatus.SELESAI },
        });

        return updatedClaim;
      });

      return res.status(200).json({
        message: 'Serah terima berhasil diverifikasi. Status laporan kini SELESAI.',
        data: completed,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input verifikasi serah terima tidak valid',
        });
      }
      console.error('[claims:handover] Error:', error);
      return res.status(500).json({
        message: 'Gagal memvalidasi serah terima',
      });
    }
  }
);

// 8. DELETE /claims/:id — Pemohon membatalkan klaim berstatus PENDING
router.delete('/claims/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const claimId = String(req.params.id || '');
    const claim = await prisma.claim.findUnique({
      where: { id: claimId },
      select: { id: true, reportId: true, claimantId: true, status: true },
    });

    if (!claim) {
      return res.status(404).json({ message: 'Klaim tidak ditemukan' });
    }
    if (claim.claimantId !== req.user!.userId) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak berwenang membatalkan klaim ini',
      });
    }
    if (claim.status !== ClaimStatus.PENDING) {
      return res.status(409).json({
        message: `Klaim berstatus ${claim.status} tidak dapat dibatalkan`,
      });
    }

    await prisma.$transaction(async (db) => {
      await db.claim.delete({ where: { id: claim.id } });
      const activeRemaining = await db.claim.count({
        where: {
          reportId: claim.reportId,
          status: { in: [ClaimStatus.PENDING, ClaimStatus.VERIFIED] },
        },
      });
      if (activeRemaining === 0) {
        await db.report.update({
          where: { id: claim.reportId },
          data: { status: ReportStatus.OPEN },
        });
      }
    });

    return res.status(200).json({ message: 'Pengajuan klaim dibatalkan' });
  } catch {
    return res.status(500).json({ message: 'Gagal membatalkan klaim' });
  }
});

export default router;
