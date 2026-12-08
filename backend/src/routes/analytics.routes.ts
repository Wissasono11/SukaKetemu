import { Router, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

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
  async (_req: AuthRequest, res: Response) => {
    try {
      const [
        byType,
        byStatus,
        byCategory,
        byCustody,
        buildingHotspots,
        roomHotspots,
      ] = await Promise.all([
        prisma.report.groupBy({ by: ['type'], _count: { _all: true } }),
        prisma.report.groupBy({ by: ['status'], _count: { _all: true } }),
        prisma.report.groupBy({ by: ['category'], _count: { _all: true } }),
        prisma.report.groupBy({
          by: ['custodyStatus'],
          where: { custodyStatus: { not: null } },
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
      return res.status(500).json({
        message: 'Gagal memuat analitik sebaran lokasi',
        error: error instanceof Error ? error.message : 'Internal Server Error',
      });
    }
  }
);

export default router;
