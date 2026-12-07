import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import {
  AuthSource,
  CustodyStatus,
  ItemCategory,
  PrismaClient,
  ReportStatus,
  ReportType,
  Role,
} from '@prisma/client';
import { encryptSecretFeature } from '../src/utils/encryption';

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
      }[];
    }[];
  }[];
}

async function main() {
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
        const room = await prisma.room.upsert({
          where: { qrCodeToken: r.qrCodeToken },
          update: { name: r.name, isSecurity: r.isSecurity, floorId: floor.id },
          create: {
            name: r.name,
            isSecurity: r.isSecurity,
            qrCodeToken: r.qrCodeToken,
            floorId: floor.id,
          },
        });
        roomsByQr.set(r.qrCodeToken, room.id);
      }
    }

    console.log(`Seed lokasi selesai: ${building.code} - ${building.name}`);
  }

  // 2. Seed Akun Operasional Lokal (untuk uji /auth/local-login) & Akun Test My-SUKA
  const adminPasswordHash = await bcrypt.hash('AdminSukaKetemu123!', 10);
  const satpamPasswordHash = await bcrypt.hash('SatpamSukaKetemu123!', 10);

  await prisma.user.upsert({
    where: { email: 'admin@sukaketemu.local' },
    update: { role: Role.ADMIN, authSource: AuthSource.local, isActive: true, passwordHash: adminPasswordHash },
    create: {
      email: 'admin@sukaketemu.local',
      name: 'Admin SukaKetemu',
      authSource: AuthSource.local,
      role: Role.ADMIN,
      passwordHash: adminPasswordHash,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'satpam@sukaketemu.local' },
    update: { role: Role.SATPAM, authSource: AuthSource.local, isActive: true, passwordHash: satpamPasswordHash },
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

  // 3. Seed Sample Laporan (FOUND & LOST) untuk uji GET /reports, /claims, & /analytics
  const lobbyId = roomsByQr.get('LOC-001');
  const posId = roomsByQr.get('LOC-002');
  const kantinId = roomsByQr.get('LOC-007') ?? lobbyId;

  if (lobbyId && posId && kantinId) {
    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000101' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000101',
        type: ReportType.FOUND,
        category: ItemCategory.BOTOL_MINUM,
        title: 'Botol Minum Corkcicle Hitam Matte',
        description: 'Ditemukan tertinggal di meja lobi FST lantai 1',
        custodyStatus: CustodyStatus.DITITIPKAN_POS,
        roomId: lobbyId,
        custodyRoomId: posId,
        status: ReportStatus.OPEN,
        userId: user1.id,
      },
    });

    const encryptedAnswer =
      process.env.SECRET_ENCRYPTION_KEY?.length === 64
        ? encryptSecretFeature('stiker linux mint di bagian bawah')
        : null;

    await prisma.report.upsert({
      where: { id: '00000000-0000-4000-8000-000000000102' },
      update: {},
      create: {
        id: '00000000-0000-4000-8000-000000000102',
        type: ReportType.LOST,
        category: ItemCategory.ELEKTRONIK,
        title: 'Charger Laptop Type-C 65W Putih',
        description: 'Ketinggalan setelah makan siang di kantin lantai 2',
        roomId: kantinId,
        secretFeatureQuestion: 'Stiker apa yang menempel di adaptor charger?',
        secretFeatureEncrypted: encryptedAnswer,
        status: ReportStatus.OPEN,
        userId: user2.id,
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
