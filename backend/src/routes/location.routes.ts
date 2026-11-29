import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { prisma } from '../lib/prisma';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';

const router = Router();

// 1. GET /api/locations/hierarchy
// Mengambil pohon hierarki Gedung -> Lantai -> Ruangan / Pos Satpam (FR-03.2)
router.get('/hierarchy', async (_req: Request, res: Response) => {
  try {
    const buildings = await prisma.building.findMany({
      orderBy: { code: 'asc' },
      include: {
        floors: {
          orderBy: { number: 'asc' },
          include: {
            rooms: {
              orderBy: { name: 'asc' },
              select: {
                id: true,
                name: true,
                isSecurity: true,
                qrCodeToken: true,
              },
            },
          },
        },
      },
    });

    return res.status(200).json({ data: buildings });
  } catch (error) {
    return res.status(500).json({
      message: 'Gagal memuat master data lokasi',
      error: error instanceof Error ? error.message : 'Internal Server Error',
    });
  }
});

// 2. GET /api/locations/qr/:token
// Resolver lokasi instan dari pemindaian stiker QR Checkpoint (FR-03.1)
router.get('/qr/:token', async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const room = await prisma.room.findUnique({
      where: { qrCodeToken: token },
      include: {
        floor: {
          include: {
            building: true,
          },
        },
      },
    });

    if (!room) {
      return res.status(404).json({ message: 'Stiker QR Checkpoint tidak terdaftar' });
    }

    return res.status(200).json({
      roomId: room.id,
      roomName: room.name,
      isSecurityPost: room.isSecurity,
      floorId: room.floor.id,
      floorNumber: room.floor.number,
      buildingId: room.floor.building.id,
      buildingName: room.floor.building.name,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Gagal memvalidasi QR Checkpoint' });
  }
});

// 3. POST /api/locations/rooms (Khusus Admin - FR-06.2)
// Menambah ruangan/pos satpam baru sekaligus menghasilkan token QR Checkpoint unik
const createRoomSchema = z.object({
  floorId: z.string().uuid(),
  name: z.string().min(2),
  isSecurity: z.boolean().default(false),
});

router.post(
  '/rooms',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const parsed = createRoomSchema.parse(req.body);
      const newRoom = await prisma.room.create({
        data: {
          floorId: parsed.floorId,
          name: parsed.name,
          isSecurity: parsed.isSecurity,
          qrCodeToken: `SKT-QR-${randomUUID().slice(0, 8).toUpperCase()}`,
        },
      });

      return res.status(201).json({
        message: 'Titik lokasi & token QR berhasil dibuat',
        data: newRoom,
      });
    } catch (error) {
      return res.status(400).json({
        message: 'Input data lokasi tidak valid',
        error: error instanceof Error ? error.message : 'Bad Request',
      });
    }
  }
);

export default router;