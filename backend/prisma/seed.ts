import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import {
  AuthSource,
  ClaimStatus,
  CustodyStatus,
  ItemCategory,
  PrismaClient,
  ReportStatus,
  ReportType,
  Role,
} from '@prisma/client';
import { encryptSecretFeature } from '../src/utils/encryption';
import { ensureSeedImages, SeedImageTheme } from './seed-images';

const prisma = new PrismaClient();

interface SeedFile {
  buildings: {
    code: string;
    name: string;
    floors: {
      number: number;
      rooms: {
        name: string;
        isSecurity: boolean;
        qrCodeToken: string;
        latitude?: number;
        longitude?: number;
      }[];
    }[];
  }[];
}

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_SEED !== 'true') {
    throw new Error('Refusing to run seed script in production without ALLOW_DEV_SEED=true');
  }

  // 1. Seed Master Lokasi dari locations.seed.json
  const seedPath = path.join(__dirname, 'locations.seed.json');
  const data = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedFile;
  const roomsByQr = new Map<string, string>();

  for (const b of data.buildings) {
    const building = await prisma.building.upsert({
      where: { code: b.code },
      update: { name: b.name },
      create: { code: b.code, name: b.name },
    });

    for (const f of b.floors) {
      const floor = await prisma.floor.upsert({
        where: { buildingId_number: { buildingId: building.id, number: f.number } },
        update: {},
        create: { buildingId: building.id, number: f.number },
      });

      for (const r of f.rooms) {
        const coords = {
          ...(r.latitude !== undefined ? { latitude: r.latitude } : {}),
          ...(r.longitude !== undefined ? { longitude: r.longitude } : {}),
        };
        const room = await prisma.room.upsert({
          where: { qrCodeToken: r.qrCodeToken },
          update: { name: r.name, isSecurity: r.isSecurity, floorId: floor.id, ...coords },
          create: {
            name: r.name,
            isSecurity: r.isSecurity,
            qrCodeToken: r.qrCodeToken,
            floorId: floor.id,
            ...coords,
          },
        });
        roomsByQr.set(r.qrCodeToken, room.id);
      }
    }

    console.log(`Seed lokasi selesai: ${building.code} - ${building.name}`);
  }

  // 2. Seed Akun Operasional Lokal (untuk uji /auth/local-login) & Akun Test My-SUKA
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const satpamPassword = process.env.SEED_SATPAM_PASSWORD;
  if (!adminPassword || !satpamPassword) {
    throw new Error('SEED_ADMIN_PASSWORD dan SEED_SATPAM_PASSWORD wajib diset sebelum menjalankan seed');
  }
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
  const satpamPasswordHash = await bcrypt.hash(satpamPassword, 10);

  await prisma.user.upsert({
    where: { email: 'admin@sukaketemu.local' },
    update: { role: Role.ADMIN, authSource: AuthSource.local, isActive: true },
    create: {
      email: 'admin@sukaketemu.local',
      name: 'Admin SukaKetemu',
      authSource: AuthSource.local,
      role: Role.ADMIN,
      passwordHash: adminPasswordHash,
      isActive: true,
    },
  });

  const satpamUser = await prisma.user.upsert({
    where: { email: 'satpam@sukaketemu.local' },
    update: { role: Role.SATPAM, authSource: AuthSource.local, isActive: true },
    create: {
      email: 'satpam@sukaketemu.local',
      name: 'Petugas Pos Satpam FST',
      authSource: AuthSource.local,
      role: Role.SATPAM,
      passwordHash: satpamPasswordHash,
      isActive: true,
    },
  });

  const user1 = await prisma.user.upsert({
    where: { email: 'mahasiswa1@student.uin-suka.ac.id' },
    update: { role: Role.USER, isActive: true },
    create: {
      mysukaUserId: '11111111-1111-4111-8111-111111111101',
      authSource: AuthSource.mysuka,
      nimNip: '23106050084',
      email: 'mahasiswa1@student.uin-suka.ac.id',
      name: 'Rozin Gunagraha',
      role: Role.USER,
      isActive: true,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { email: 'mahasiswa2@student.uin-suka.ac.id' },
    update: { role: Role.USER, isActive: true },
    create: {
      mysukaUserId: '11111111-1111-4111-8111-111111111102',
      authSource: AuthSource.mysuka,
      nimNip: '23106050002',
      email: 'mahasiswa2@student.uin-suka.ac.id',
      name: 'Bayu Wicaksono',
      role: Role.USER,
      isActive: true,
    },
  });

  // 3. Seed Sample Laporan (FOUND & LOST) & Klaim untuk uji semua fitur
  const lobbyId = roomsByQr.get('LOC-001');
  const posId = roomsByQr.get('LOC-002');
  const ruang101Id = roomsByQr.get('LOC-003') ?? lobbyId;
  const ruang105Id = roomsByQr.get('LOC-010') ?? lobbyId;
  const kantinId = roomsByQr.get('LOC-007') ?? lobbyId;
  const musholaId = roomsByQr.get('LOC-009') ?? lobbyId;

  if (lobbyId && posId && ruang101Id && ruang105Id && kantinId && musholaId) {
    const imageThemes: Record<string, SeedImageTheme> = {
      '00000000-0000-4000-8000-000000000101': 'tumbler',
      '00000000-0000-4000-8000-000000000102': 'charger',
      '00000000-0000-4000-8000-000000000103': 'tws',
      '00000000-0000-4000-8000-000000000104': 'ktm',
      '00000000-0000-4000-8000-000000000105': 'wallet',
      '00000000-0000-4000-8000-000000000106': 'mukena',
      '00000000-0000-4000-8000-000000000107': 'glasses',
      '00000000-0000-4000-8000-000000000108': 'keychain',
      '00000000-0000-4000-8000-000000000109': 'wallet',
    };

    const imageEntries = await Promise.all(
      Object.entries(imageThemes).map(async ([id, theme]) => [id, await ensureSeedImages(id, theme)] as const)
    );
    const seedImages = Object.fromEntries(imageEntries);

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000101' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000101'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000101'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000101',
        type: ReportType.FOUND,
        category: ItemCategory.BOTOL_MINUM,
        title: 'Botol Minum Corkcicle Hitam Matte',
        description: 'Ditemukan tertinggal di meja lobi FST lantai 1',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000101'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000101'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: lobbyId,
        custodyRoomId: posId,
        status: ReportStatus.OPEN,
        userId: user1.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000103' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000103'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000103'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000103',
        type: ReportType.FOUND,
        category: ItemCategory.ELEKTRONIK,
        title: 'TWS Soundcore R50i Hitam',
        description: 'Earbud case hitam matte ditemukan di Ruang 101 setelah kelas pagi',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000103'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000103'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: ruang101Id,
        custodyRoomId: posId,
        status: ReportStatus.IN_VERIFICATION,
        userId: user1.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000104' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000104'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000104'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000104',
        type: ReportType.FOUND,
        category: ItemCategory.DOKUMEN_KTM,
        title: 'KTM Mahasiswa FST (UIN Suka)',
        description: 'Kartu Tanda Mahasiswa ditemukan di meja kantin lantai 2',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000104'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000104'].privateImgUrl,
        custodyStatus: CustodyStatus.DIBAWA_PENEMU,
        finderContact: '081234567890',
        roomId: kantinId,
        status: ReportStatus.OPEN,
        userId: user1.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000105' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000105'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000105'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000105',
        type: ReportType.FOUND,
        category: ItemCategory.TAS_DOMPET,
        title: 'Dompet Kulit Cokelat Lipat',
        description: 'Diamankan dari area mushola lantai 3, terdapat beberapa kartu di dalamnya',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000105'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000105'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: musholaId,
        custodyRoomId: posId,
        status: ReportStatus.IN_VERIFICATION,
        userId: satpamUser.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000106' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000106'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000106'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000106',
        type: ReportType.FOUND,
        category: ItemCategory.PERLENGKAPAN_IBADAH,
        title: 'Mukena Parasut Khaki + Pouch',
        description: 'Tertinggal di rak mukena mushola lantai 3',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000106'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000106'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: musholaId,
        custodyRoomId: posId,
        status: ReportStatus.OPEN,
        userId: user2.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000107' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000107'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000107'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000107',
        type: ReportType.FOUND,
        category: ItemCategory.AKSESORIS_PRIBADI,
        title: 'Kacamata Frame Titanium Hitam + Hardcase',
        description: 'Ditemukan di kursi baris tengah Ruang 105 Teatrikal setelah seminar',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000107'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000107'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: ruang105Id,
        custodyRoomId: posId,
        status: ReportStatus.READY_FOR_HANDOVER,
        userId: satpamUser.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000108' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000108'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000108'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000108',
        type: ReportType.FOUND,
        category: ItemCategory.LAINNYA,
        title: 'Gantungan Kunci Motor Honda + STNK Holder',
        description: 'Ditemukan di area parkir dekat lobi FST, sudah diserahkan ke pemilik',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000108'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000108'].privateImgUrl,
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: lobbyId,
        custodyRoomId: posId,
        status: ReportStatus.SELESAI,
        userId: satpamUser.id,
      },
    });

    const encryptedAnswer =
      process.env.SECRET_ENCRYPTION_KEY?.length === 64
        ? encryptSecretFeature('stiker linux mint di bagian bawah')
        : null;

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000102' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000102'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000102'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000102',
        type: ReportType.LOST,
        category: ItemCategory.ELEKTRONIK,
        title: 'Charger Laptop Type-C 65W Putih',
        description: 'Ketinggalan setelah makan siang di kantin lantai 2',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000102'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000102'].privateImgUrl,
        roomId: kantinId,
        secretFeatureQuestion: 'Stiker apa yang menempel di adaptor charger?',
        secretFeatureEncrypted: encryptedAnswer,
        status: ReportStatus.OPEN,
        userId: user2.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000109' },
      update: {
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000109'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000109'].privateImgUrl,
      },
      create: {
        id: '00000000-0000-4000-8000-000000000109',
        type: ReportType.LOST,
        category: ItemCategory.TAS_DOMPET,
        title: 'Dompet Lipat Kulit Cokelat',
        description: 'Hilang di sekitar tempat wudhu / mushola lantai 3, berisi kartu perpus UIN Suka',
        publicImgUrl: seedImages['00000000-0000-4000-8000-000000000109'].publicImgUrl,
        privateImgUrl: seedImages['00000000-0000-4000-8000-000000000109'].privateImgUrl,
        roomId: musholaId,
        secretFeatureQuestion: 'Kartu apa yang ada di slot kanan dompet?',
        status: ReportStatus.OPEN,
        userId: user2.id,
      },
    });

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000110' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000110',
        type: ReportType.LOST,
        category: ItemCategory.BOTOL_MINUM,
        title: 'Tumbler Hitam Matte 475ml',
        description: 'Tertinggal di sofa area lobi FST lantai 1 (laporan tanpa foto untuk uji fallback UI)',
        roomId: lobbyId,
        status: ReportStatus.OPEN,
        userId: user1.id,
      },
    });

    // Klaim PENDING masuk ke laporan satpam (untuk uji Approve/Reject -> terbit QR+OTP)
    await prisma.claim.upsert({
      where: { id: '00000000-0000-4000-8000-000000000201' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000201',
        reportId: '00000000-0000-4000-8000-000000000105',
        claimantId: user2.id,
        challengeAnswer: 'Ada foto kecil dan kartu perpustakaan UIN Suka di slot kanan',
        status: ClaimStatus.PENDING,
      },
    });

    // Klaim PENDING milik satpam pada laporan user1 (untuk uji tab Tiket Klaim & batalkan)
    await prisma.claim.upsert({
      where: { id: '00000000-0000-4000-8000-000000000202' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000202',
        reportId: '00000000-0000-4000-8000-000000000103',
        claimantId: satpamUser.id,
        challengeAnswer: 'Terdapat goresan tipis di engsel case dan pairing nama Soundcore-Bayu',
        status: ClaimStatus.PENDING,
      },
    });

    // Klaim VERIFIED (siap serah terima di pos satpam)
    await prisma.claim.upsert({
      where: { id: '00000000-0000-4000-8000-000000000203' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000203',
        reportId: '00000000-0000-4000-8000-000000000107',
        claimantId: user1.id,
        challengeAnswer: 'Hardcase warna abu-abu dengan kain lap lensa biru di dalamnya',
        status: ClaimStatus.VERIFIED,
        qrTicketToken: 'SKT-SEED-VERIFY-01',
      },
    });

    // Klaim COMPLETED (riwayat serah terima selesai untuk analitik & audit)
    await prisma.claim.upsert({
      where: { id: '00000000-0000-4000-8000-000000000204' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000204',
        reportId: '00000000-0000-4000-8000-000000000108',
        claimantId: user2.id,
        challengeAnswer: 'Gantungan kulit hitam bertuliskan Honda dan STNK atas nama Bayu',
        status: ClaimStatus.COMPLETED,
        qrTicketToken: 'SKT-SEED-DONE-01',
        verifiedById: satpamUser.id,
        handedOverAt: new Date(Date.now() - 24 * 3600 * 1000),
      },
    });

    // Klaim REJECTED (uji tampilan status ditolak)
    await prisma.claim.upsert({
      where: { id: '00000000-0000-4000-8000-000000000205' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000205',
        reportId: '00000000-0000-4000-8000-000000000101',
        claimantId: user2.id,
        challengeAnswer: 'Botol warna biru muda ukuran 1 liter',
        status: ClaimStatus.REJECTED,
      },
    });
  }

  console.log('Seed akun test & sample laporan selesai.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
