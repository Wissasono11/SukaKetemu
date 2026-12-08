import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middlewares/auth.middleware';

const router = Router();

// 1. GET /notifications — Ambil 30 notifikasi terbaru milik pengguna + jumlah belum dibaca
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const [data, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return res.status(200).json({ data, unreadCount });
  } catch (error) {
    console.error('[notifications:list] Error:', error);
    return res.status(500).json({
      message: 'Gagal memuat daftar notifikasi',
    });
  }
});

// 2. PATCH /notifications/:id/read — Tandai satu notifikasi sudah dibaca
router.patch('/:id/read', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const notificationId = String(req.params.id || '');
    const userId = req.user!.userId;

    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Notifikasi tidak ditemukan' });
    }
    if (existing.userId !== userId) {
      return res.status(403).json({
        error: 'access_denied',
        message: 'Anda tidak berwenang mengakses notifikasi ini',
      });
    }

    const updated = existing.isRead
      ? existing
      : await prisma.notification.update({
          where: { id: notificationId },
          data: { isRead: true },
        });

    return res.status(200).json({ data: updated });
  } catch (error) {
    console.error('[notifications:read] Error:', error);
    return res.status(500).json({
      message: 'Gagal memperbarui status notifikasi',
    });
  }
});

// 3. POST /notifications/read-all — Tandai semua notifikasi pengguna sudah dibaca
router.post('/read-all', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return res.status(200).json({
      message: 'Semua notifikasi telah ditandai sudah dibaca',
      updatedCount: result.count,
    });
  } catch (error) {
    console.error('[notifications:read-all] Error:', error);
    return res.status(500).json({
      message: 'Gagal menandai semua notifikasi sebagai dibaca',
    });
  }
});

export default router;
