import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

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
  const seedPath = path.join(__dirname, 'locations.seed.json');
  const data = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedFile;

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
        await prisma.room.upsert({
          where: { qrCodeToken: r.qrCodeToken },
          update: { name: r.name, isSecurity: r.isSecurity, floorId: floor.id },
          create: {
            name: r.name,
            isSecurity: r.isSecurity,
            qrCodeToken: r.qrCodeToken,
            floorId: floor.id,
          },
        });
      }
    }

    console.log(`Seed lokasi selesai: ${building.code} - ${building.name}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
