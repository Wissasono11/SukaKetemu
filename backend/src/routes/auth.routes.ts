import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

const router = Router();

// Daftar akun dummy bawaan untuk memudahkan pengujian lintas peran (FR-01.2)
const DUMMY_ACCOUNTS: Record<Role, { ssoId: string; name: string; email: string; phone: string }> = {
  OWNER: {
    ssoId: '23106050001',
    name: 'Ozin (Dummy Owner)',
    email: '23106050001@student.uin-suka.ac.id',
    phone: '081234567801',
  },
  FINDER: {
    ssoId: '23106050084',
    name: 'Rozin (Dummy Finder)',
    email: '23106050084@student.uin-suka.ac.id',
    phone: '081234567802',
  },
  SATPAM: {
    ssoId: 'SATPAM-01',
    name: 'Bapak Budi (Dummy Pos FST)',
    email: 'pos.fst@uin-suka.ac.id',
    phone: '081234567803',
  },
  ADMIN: {
    ssoId: 'NIP-ADMIN-01',
    name: 'Admin Fasilitas FST',
    email: 'admin.fst@uin-suka.ac.id',
    phone: '081234567804',
  },
};

const mockLoginSchema = z.object({
  role: z.enum(['OWNER', 'FINDER', 'SATPAM', 'ADMIN']).default('OWNER'),
  // Opsional jika ingin mengetes dengan data kustom selain preset di atas
  ssoId: z.string().optional(),
  name: z.string().optional(),
  email: z.string().email().optional(),
});

// Endpoint sementara selama akses Superapp SSO Broker belum tersedia
if (process.env.AUTH_MODE === 'mock') {
  router.post('/mock-login', async (req: Request, res: Response) => {
    try {
      const parsed = mockLoginSchema.parse(req.body);
      const role = parsed.role as Role;
      const preset = DUMMY_ACCOUNTS[role];

      const userData = {
        ssoId: parsed.ssoId || preset.ssoId,
        name: parsed.name || preset.name,
        email: parsed.email || preset.email,
        phone: preset.phone,
        role,
      };

      // Upsert ke tabel User Supabase agar relasi foreign key (Report & Claim) tetap valid
      const user = await prisma.user.upsert({
        where: { ssoId: userData.ssoId },
        update: {
          name: userData.name,
          email: userData.email,
          role: userData.role,
        },
        create: userData,
      });

      // Terbitkan JWT internal dengan struktur payload yang identik dengan SSO asli
      const accessToken = jwt.sign(
        { userId: user.id, role: user.role },
        process.env.JWT_SECRET!,
        { expiresIn: '24h' }
      );

      return res.status(200).json({
        message: `Mock login berhasil sebagai ${user.role}`,
        accessToken,
        user: {
          id: user.id,
          ssoId: user.ssoId,
          name: user.name,
          role: user.role,
        },
      });
    } catch (error) {
      return res.status(400).json({
        message: 'Gagal melakukan mock login',
        error: error instanceof Error ? error.message : 'Bad Request',
      });
    }
  });
}

// Endpoint SSO asli tetap dipertahankan untuk integrasi dengan Radinka
router.post('/sso-callback', async (req: Request, res: Response) => {
  // ... kode verifikasi SUPERAPP_JWT_PUBLIC_KEY sebelumnya
});

// const ssoPayloadSchema = z.object({
//   sub: z.string(), // NIM / NIP / ID unik dari SSO Kampus
//   name: z.string(),
//   email: z.string().email(),
//   role: z.enum(['OWNER', 'FINDER', 'SATPAM', 'ADMIN']).optional(),
// });

// router.post('/sso-callback', async (req: Request, res: Response) => {
//   try {
//     const { ssoToken } = req.body;
//     if (!ssoToken) {
//       return res.status(400).json({ message: 'Token SSO tidak ditemukan' });
//     }

//     // 1. Verifikasi Signed JWT dari Superapp Kampus
//     const verificationKey = process.env.SUPERAPP_JWT_PUBLIC_KEY || process.env.JWT_SECRET!;
//     const decoded = jwt.verify(ssoToken, verificationKey);
//     const parsed = ssoPayloadSchema.parse(decoded);

//     // 2. Upsert data user ke database (default role: OWNER untuk civitas umum)
//     const user = await prisma.user.upsert({
//       where: { ssoId: parsed.sub },
//       update: {
//         name: parsed.name,
//         email: parsed.email,
//       },
//       create: {
//         ssoId: parsed.sub,
//         name: parsed.name,
//         email: parsed.email,
//         role: (parsed.role as Role) || Role.OWNER,
//       },
//     });

//     // 3. Terbitkan JWT sesi internal aplikasi SukaKetemu
//     const accessToken = jwt.sign(
//       { userId: user.id, role: user.role },
//       process.env.JWT_SECRET!,
//       { expiresIn: '24h' }
//     );

//     return res.status(200).json({
//       message: 'Autentikasi SSO berhasil',
//       accessToken,
//       user: {
//         id: user.id,
//         name: user.name,
//         role: user.role,
//       },
//     });
//   } catch (error) {
//     return res.status(401).json({
//       message: 'Verifikasi token SSO gagal atau kedaluwarsa',
//       error: error instanceof Error ? error.message : 'Unauthorized',
//     });
//   }
// });

export default router;