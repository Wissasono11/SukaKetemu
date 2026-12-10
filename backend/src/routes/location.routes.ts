import { Router, Request, Response } from 'express';
import { z, ZodError } from 'zod';
import { randomUUID } from 'crypto';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, authorizeRoles, optionalAuthenticate, rateLimit } from '../middlewares/auth.middleware';

const router = Router();

// 1. GET /locations/hierarchy
// Mengambil pohon hierarki Gedung -> Lantai -> Ruangan / Pos Satpam (FR-03.2)
router.get('/hierarchy', optionalAuthenticate, async (req: AuthRequest, res: Response) => {
  try {
    const isStaff = req.user?.role === Role.SATPAM || req.user?.role === Role.ADMIN;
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
                ...(isStaff ? { qrCodeToken: true } : {}),
                latitude: true,
                longitude: true,
              },
            },
          },
        },
      },
    });

    return res.status(200).json({ data: buildings });
  } catch (error) {
    console.error('[locations:hierarchy] Error:', error);
    return res.status(500).json({
      message: 'Gagal memuat master data lokasi',
    });
  }
});

// 2. GET /locations/security-posts
// Daftar Pos Satpam aktif untuk pilihan penitipan barang temuan (FR-02.1)
router.get('/security-posts', async (_req: Request, res: Response) => {
  try {
    const posts = await prisma.room.findMany({
      where: { isSecurity: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
        floor: {
          select: {
            id: true,
            number: true,
            building: {
              select: { id: true, code: true, name: true },
            },
          },
        },
        assignedOfficers: {
          where: { isActive: true, role: Role.SATPAM },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            shiftLabel: true,
          },
        },
      },
    });

    return res.status(200).json({ data: posts });
  } catch (error) {
    console.error('[locations:security-posts] Error:', error);
    return res.status(500).json({
      message: 'Gagal memuat daftar Pos Satpam',
    });
  }
});

// 3. GET /locations/qr/:token
// Resolver lokasi instan dari pemindaian stiker QR Checkpoint (FR-03.1)
router.get('/qr/:token', rateLimit({ bucket: 'qr_lookup', max: 60, windowSec: 60 }), async (req: Request, res: Response) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!token) {
      return res.status(400).json({ message: 'Token QR tidak valid' });
    }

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
  } catch {
    return res.status(500).json({ message: 'Gagal memvalidasi QR Checkpoint' });
  }
});

// 4. POST /locations/buildings (Khusus Admin - FR-06.2)
const createBuildingSchema = z.object({
  code: z.string().min(2).max(32).trim().toUpperCase(),
  name: z.string().min(3).max(120).trim(),
});

router.post(
  '/buildings',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const parsed = createBuildingSchema.parse(req.body);
      const building = await prisma.building.create({
        data: parsed,
      });
      return res.status(201).json({
        message: 'Gedung berhasil ditambahkan',
        data: building,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'Kode gedung sudah terdaftar' });
      }
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input data gedung tidak valid',
        });
      }
      console.error('[locations:buildings:create] Error:', error);
      return res.status(500).json({ message: 'Gagal menambahkan gedung' });
    }
  }
);

// 5. POST /locations/floors (Khusus Admin - FR-06.2)
const createFloorSchema = z.object({
  buildingId: z.string().uuid(),
  number: z.number().int().min(-5).max(100),
});

router.post(
  '/floors',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const parsed = createFloorSchema.parse(req.body);
      const building = await prisma.building.findUnique({ where: { id: parsed.buildingId } });
      if (!building) {
        return res.status(404).json({ message: 'Gedung tidak ditemukan' });
      }

      const floor = await prisma.floor.create({ data: parsed });
      return res.status(201).json({
        message: 'Lantai berhasil ditambahkan',
        data: floor,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return res.status(409).json({ message: 'Nomor lantai pada gedung ini sudah ada' });
      }
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input data lantai tidak valid',
        });
      }
      console.error('[locations:floors:create] Error:', error);
      return res.status(500).json({ message: 'Gagal menambahkan lantai' });
    }
  }
);

// 6. POST /locations/rooms (Khusus Admin - FR-06.2)
// Menambah ruangan/pos satpam baru sekaligus menghasilkan token QR Checkpoint unik
const createRoomSchema = z
  .object({
    floorId: z.string().uuid(),
    name: z.string().min(2).max(120).trim(),
    isSecurity: z.boolean().default(false),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
  })
  .refine((val) => (val.latitude == null) === (val.longitude == null), {
    message: 'Latitude dan longitude harus diisi berpasangan',
  });

router.post(
  '/rooms',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const parsed = createRoomSchema.parse(req.body);
      const floor = await prisma.floor.findUnique({ where: { id: parsed.floorId } });
      if (!floor) {
        return res.status(404).json({ message: 'Lantai tidak ditemukan' });
      }

      const newRoom = await prisma.room.create({
        data: {
          floorId: parsed.floorId,
          name: parsed.name,
          isSecurity: parsed.isSecurity,
          qrCodeToken: `SKT-QR-${randomUUID().slice(0, 8).toUpperCase()}`,
          latitude: parsed.latitude ?? null,
          longitude: parsed.longitude ?? null,
        },
      });

      return res.status(201).json({
        message: 'Titik lokasi & token QR berhasil dibuat',
        data: newRoom,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input data lokasi tidak valid',
        });
      }
      console.error('[locations:rooms:create] Error:', error);
      return res.status(500).json({ message: 'Gagal menambahkan titik lokasi' });
    }
  }
);

// 7. PATCH /locations/rooms/:id (Khusus Admin - FR-06.2)
const updateRoomSchema = z
  .object({
    floorId: z.string().uuid().optional(),
    name: z.string().min(2).max(120).trim().optional(),
    isSecurity: z.boolean().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
  })
  .refine((val) => (val.latitude == null) === (val.longitude == null), {
    message: 'Latitude dan longitude harus diisi berpasangan',
  });

router.patch(
  '/rooms/:id',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const parsed = updateRoomSchema.parse(req.body);

      const existing = await prisma.room.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ message: 'Ruangan tidak ditemukan' });
      }

      if (parsed.floorId) {
        const floor = await prisma.floor.findUnique({ where: { id: parsed.floorId } });
        if (!floor) {
          return res.status(404).json({ message: 'Lantai tidak ditemukan' });
        }
      }

      const updated = await prisma.room.update({
        where: { id },
        data: {
          ...(parsed.floorId !== undefined ? { floorId: parsed.floorId } : {}),
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          ...(parsed.isSecurity !== undefined ? { isSecurity: parsed.isSecurity } : {}),
          ...(parsed.latitude !== undefined ? { latitude: parsed.latitude } : {}),
          ...(parsed.longitude !== undefined ? { longitude: parsed.longitude } : {}),
        },
      });

      return res.status(200).json({
        message: 'Titik lokasi berhasil diperbarui',
        data: updated,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          message: error.issues[0]?.message || 'Input pembaruan lokasi tidak valid',
        });
      }
      console.error('[locations:rooms:update] Error:', error);
      return res.status(500).json({ message: 'Gagal memperbarui titik lokasi' });
    }
  }
);

// 8. DELETE /locations/rooms/:id (Khusus Admin - FR-06.2)
router.delete(
  '/rooms/:id',
  authenticate,
  authorizeRoles(Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '').trim();
      const existing = await prisma.room.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ message: 'Ruangan tidak ditemukan' });
      }

      await prisma.room.delete({ where: { id } });
      return res.status(200).json({ message: 'Titik lokasi berhasil dihapus' });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        return res.status(409).json({
          message: 'Ruangan tidak dapat dihapus karena masih memiliki laporan terkait',
        });
      }
      console.error('[locations:rooms:delete] Error:', error);
      return res.status(500).json({
        message: 'Gagal menghapus titik lokasi',
      });
    }
  }
);

export default router;
