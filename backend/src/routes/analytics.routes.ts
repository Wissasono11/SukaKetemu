import { Router, Response } from 'express';
import { Prisma, Role } from '@prisma/client';
import { z, ZodError } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function parseDateParam(value: string, boundary: 'start' | 'end'): Date | null {
  if (DATE_ONLY_REGEX.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const utcDate =
      boundary === 'start'
        ? new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
        : new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
    if (
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      return null;
    }
    return utcDate;
  }

  if (ISO_DATETIME_REGEX.test(value)) {
    const timestamp = Date.parse(value);
    if (!Number.isNaN(timestamp)) {
      return new Date(timestamp);
    }
  }

  return null;
}

const hotspotsQuerySchema = z.object({
  from: z
    .string()
    .trim()
    .refine((val) => parseDateParam(val, 'start') !== null, {
      message: 'Format tanggal from tidak valid',
    })
    .optional(),
  to: z
    .string()
    .trim()
    .refine((val) => parseDateParam(val, 'end') !== null, {
      message: 'Format tanggal to tidak valid',
    })
    .optional(),
});

interface BuildingHotspotRow {
  buildingId: string;
  buildingCode: string;
  buildingName: string;
  totalReports: number;
  lostCount: number;
  foundCount: number;
  completedCount: number;
}

interface RoomHotspotRow {
  roomId: string;
  roomName: string;
  floorNumber: number;
  buildingName: string;
  totalReports: number;
}

// GET /analytics/hotspots — Statistik titik rawan kehilangan & kategori (FR-06.1)
router.get(
  '/hotspots',
  authenticate,
  authorizeRoles(Role.ADMIN, Role.SATPAM),
  async (req: AuthRequest, res: Response) => {
    try {
      const parsedQuery = hotspotsQuerySchema.parse({
        from: typeof req.query.from === 'string' && req.query.from.trim() !== '' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' && req.query.to.trim() !== '' ? req.query.to : undefined,
      });

      const fromDate = parsedQuery.from ? parseDateParam(parsedQuery.from, 'start') : null;
      const toDate = parsedQuery.to ? parseDateParam(parsedQuery.to, 'end') : null;

      if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
        return res.status(400).json({
          message: 'Rentang tanggal tidak valid: tanggal mulai harus sebelum tanggal akhir.',
        });
      }

      const createdAtFilter: Prisma.DateTimeFilter | undefined =
        fromDate || toDate
          ? {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            }
          : undefined;

      const reportWhere: Prisma.ReportWhereInput | undefined = createdAtFilter
        ? { createdAt: createdAtFilter }
        : undefined;

      const roomDateConditions: Prisma.Sql[] = [];
      if (fromDate) {
        roomDateConditions.push(Prisma.sql`r."createdAt" >= ${fromDate}`);
      }
      if (toDate) {
        roomDateConditions.push(Prisma.sql`r."createdAt" <= ${toDate}`);
      }
      const roomWhereClause =
        roomDateConditions.length > 0
          ? Prisma.sql`WHERE ${Prisma.join(roomDateConditions, ' AND ')}`
          : Prisma.empty;

      const [
        byType,
        byStatus,
        byCategory,
        byCustody,
        buildingHotspots,
        roomHotspots,
      ] = await Promise.all([
        prisma.report.groupBy({
          by: ['type'],
          ...(reportWhere ? { where: reportWhere } : {}),
          _count: { _all: true },
        }),
        prisma.report.groupBy({
          by: ['status'],
          ...(reportWhere ? { where: reportWhere } : {}),
          _count: { _all: true },
        }),
        prisma.report.groupBy({
          by: ['category'],
          ...(reportWhere ? { where: reportWhere } : {}),
          _count: { _all: true },
        }),
        prisma.report.groupBy({
          by: ['custodyStatus'],
          where: {
            custodyStatus: { not: null },
            ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
          },
          _count: { _all: true },
        }),
        prisma.$queryRaw<BuildingHotspotRow[]>`
          SELECT
            b.id AS "buildingId",
            b.code AS "buildingCode",
            b.name AS "buildingName",
            COUNT(r.id)::int AS "totalReports",
            COUNT(*) FILTER (WHERE r.type = 'LOST')::int AS "lostCount",
            COUNT(*) FILTER (WHERE r.type = 'FOUND')::int AS "foundCount",
            COUNT(*) FILTER (WHERE r.status = 'SELESAI')::int AS "completedCount"
          FROM "Building" b
          LEFT JOIN "Floor" f ON f."buildingId" = b.id
          LEFT JOIN "Room" rm ON rm."floorId" = f.id
          LEFT JOIN "Report" r ON r."roomId" = rm.id
            ${fromDate ? Prisma.sql`AND r."createdAt" >= ${fromDate}` : Prisma.empty}
            ${toDate ? Prisma.sql`AND r."createdAt" <= ${toDate}` : Prisma.empty}
          GROUP BY b.id, b.code, b.name
          ORDER BY "totalReports" DESC
        `,
        prisma.$queryRaw<RoomHotspotRow[]>`
          SELECT
            rm.id AS "roomId",
            rm.name AS "roomName",
            f.number AS "floorNumber",
            b.name AS "buildingName",
            COUNT(r.id)::int AS "totalReports"
          FROM "Report" r
          JOIN "Room" rm ON rm.id = r."roomId"
          JOIN "Floor" f ON f.id = rm."floorId"
          JOIN "Building" b ON b.id = f."buildingId"
          ${roomWhereClause}
          GROUP BY rm.id, rm.name, f.number, b.name
          ORDER BY "totalReports" DESC
          LIMIT 10
        `,
      ]);

      return res.status(200).json({
        data: {
          summary: {
            byType: byType.map((row) => ({ type: row.type, count: row._count._all })),
            byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
            byCategory: byCategory.map((row) => ({ category: row.category, count: row._count._all })),
            byCustody: byCustody.map((row) => ({
              custodyStatus: row.custodyStatus,
              count: row._count._all,
            })),
          },
          buildingHotspots,
          roomHotspots,
        },
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: 'Parameter tanggal tidak valid. Gunakan format YYYY-MM-DD atau ISO 8601.',
        });
      }
      console.error('[analytics:hotspots] Error:', error);
      return res.status(500).json({
        message: 'Gagal memuat analitik sebaran lokasi',
      });
    }
  }
);

export default router;
