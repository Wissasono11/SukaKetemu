import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z, ZodError } from 'zod';
import { AuthSource, Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { revokeLocalSessionsByUserId } from '../lib/session';
import { authenticate, AuthRequest, authorizeRoles, rateLimit } from '../middlewares/auth.middleware';

const router = Router();

const STAFF_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  assignedRoomId: true,
  shiftLabel: true,
  assignedRoom: {
    select: { id: true, name: true },
  },
  createdAt: true,
  updatedAt: true,
} as const;

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['SATPAM', 'ADMIN']),
  password: z.string().min(10).max(128),
  assignedRoomId: z.string().uuid().nullable().optional(),
  shiftLabel: z.string().trim().max(60).nullable().optional(),
});

const updateStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    role: z.enum(['SATPAM', 'ADMIN']).optional(),
    isActive: z.boolean().optional(),
    password: z.string().min(10).max(128).optional(),
    assignedRoomId: z.string().uuid().nullable().optional(),
    shiftLabel: z.string().trim().max(60).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diperbarui.',
  });

async function assertValidSecurityRoom(roomId: string): Promise<boolean> {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { isSecurity: true },
  });
  return Boolean(room?.isSecurity);
}

const staffWriteRateLimit = rateLimit({
  bucket: 'admin_staff_write',
  max: 30,
  windowSec: 300,
});

router.use(authenticate, authorizeRoles(Role.ADMIN));

router.get('/staff', async (_req: AuthRequest, res: Response) => {
  try {
    const staff = await prisma.user.findMany({
      where: { authSource: AuthSource.local },
      orderBy: { createdAt: 'desc' },
      select: STAFF_SELECT,
    });

    return res.status(200).json({ data: staff });
  } catch (error) {
    console.error('[admin:get-staff] Error:', error);
    return res.status(500).json({
      message: 'Gagal memuat daftar akun petugas.',
    });
  }
});

router.post('/staff', staffWriteRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createStaffSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });

    if (existing) {
      return res.status(409).json({
        message: 'Email sudah terdaftar.',
      });
    }

    if (parsed.assignedRoomId) {
      const validRoom = await assertValidSecurityRoom(parsed.assignedRoomId);
      if (!validRoom) {
        return res.status(400).json({ message: 'Pos Satpam yang dipilih tidak valid.' });
      }
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);

    const created = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        role: parsed.role as Role,
        authSource: AuthSource.local,
        passwordHash,
        isActive: true,
        assignedRoomId: parsed.assignedRoomId ?? null,
        shiftLabel: parsed.shiftLabel ? parsed.shiftLabel : null,
      },
      select: STAFF_SELECT,
    });

    return res.status(201).json({
      message: 'Akun petugas berhasil dibuat.',
      data: created,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        message: 'Data akun petugas tidak valid.',
      });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return res.status(409).json({
        message: 'Email sudah terdaftar.',
      });
    }
    console.error('[admin:create-staff] Error:', error);
    return res.status(500).json({
      message: 'Gagal membuat akun petugas.',
    });
  }
});

router.patch('/staff/:id', staffWriteRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      return res.status(400).json({
        message: 'ID akun petugas tidak valid.',
      });
    }

    const parsed = updateStaffSchema.parse(req.body);

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, authSource: true },
    });

    if (!target) {
      return res.status(404).json({
        message: 'Akun petugas tidak ditemukan.',
      });
    }

    if (target.authSource !== AuthSource.local) {
      return res.status(400).json({
        message: 'Hanya akun lokal operasional yang dapat dikelola.',
      });
    }

    const currentUserId = req.user!.userId;
    if (id === currentUserId && parsed.isActive === false) {
      return res.status(400).json({
        message: 'Anda tidak dapat menonaktifkan akun yang sedang digunakan.',
      });
    }

    if (id === currentUserId && parsed.role === 'SATPAM') {
      return res.status(400).json({
        message: 'Anda tidak dapat menurunkan peran akun yang sedang digunakan.',
      });
    }

    const updateData: Prisma.UserUpdateInput = {};
    if (parsed.name !== undefined) {
      updateData.name = parsed.name;
    }
    if (parsed.role !== undefined) {
      updateData.role = parsed.role as Role;
    }
    if (parsed.isActive !== undefined) {
      updateData.isActive = parsed.isActive;
    }
    if (parsed.password !== undefined) {
      updateData.passwordHash = await bcrypt.hash(parsed.password, 10);
    }
    if (parsed.assignedRoomId !== undefined) {
      if (parsed.assignedRoomId === null) {
        updateData.assignedRoom = { disconnect: true };
      } else {
        const validRoom = await assertValidSecurityRoom(parsed.assignedRoomId);
        if (!validRoom) {
          return res.status(400).json({ message: 'Pos Satpam yang dipilih tidak valid.' });
        }
        updateData.assignedRoom = { connect: { id: parsed.assignedRoomId } };
      }
    }
    if (parsed.shiftLabel !== undefined) {
      updateData.shiftLabel = parsed.shiftLabel ? parsed.shiftLabel : null;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: STAFF_SELECT,
    });

    if (parsed.isActive === false || parsed.password !== undefined || parsed.role !== undefined) {
      await revokeLocalSessionsByUserId(id);
    }

    return res.status(200).json({
      message: 'Akun petugas berhasil diperbarui.',
      data: updated,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        message: 'Data pembaruan akun tidak valid.',
      });
    }
    console.error('[admin:update-staff] Error:', error);
    return res.status(500).json({
      message: 'Gagal memperbarui akun petugas.',
    });
  }
});

export default router;
