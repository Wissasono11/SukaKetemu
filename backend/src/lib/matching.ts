import { ReportType } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Mengonversi array number[512] menjadi literal string pgvector: "[0.12,-0.34,...]"
 */
function toPgVectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`;
}

/**
 * Menyimpan vektor 512-d ke PostgreSQL dan mengubah status menjadi COMPLETED
 */
export async function saveReportEmbedding(reportId: string, embedding: number[]) {
  const vectorLiteral = toPgVectorLiteral(embedding);
  await prisma.$executeRaw`
    UPDATE "Report"
    SET embedding = ${vectorLiteral}::vector,
        "vectorStatus" = 'COMPLETED',
        "updatedAt" = NOW()
    WHERE id = ${reportId}
  `;
}

/**
 * Menghitung skor kedekatan lokasi hierarkis S_loc (0.0 - 1.0)
 */
function computeLocationScore(
  src: { roomId: string; floorId: string; buildingId: string },
  cand: { roomId: string; floorId: string; buildingId: string }
): number {
  if (src.roomId === cand.roomId) return 1.0;        // Ruangan / titik persis sama
  if (src.floorId === cand.floorId) return 0.75;     // Lantai sama, gedung sama
  if (src.buildingId === cand.buildingId) return 0.45; // Gedung sama, beda lantai
  return 0.1;                                         // Beda gedung di area kampus
}

/**
 * Menghitung skor kedekatan waktu kejadian S_time (peluruhan eksponensial, paruh waktu ~72 jam)
 */
function computeTimeScore(srcTime: Date, candTime: Date): number {
  const diffHours = Math.abs(srcTime.getTime() - candTime.getTime()) / (1000 * 60 * 60);
  return Math.exp(-diffHours / 72);
}

interface CandidateRow {
  id: string;
  title: string;
  category: string;
  description: string | null;
  custodyStatus: string | null;
  publicImgUrl: string | null;
  incidentTime: Date;
  roomId: string;
  roomName: string;
  floorId: string;
  floorNumber: number;
  buildingId: string;
  buildingName: string;
  custodyRoomName: string | null;
  cosineSim: number;
}

/**
 * Mencari Top-5 Matches lintas tipe laporan (LOST <-> FOUND) menggunakan indeks HNSW pgvector
 * dan mengurutkan ulang dengan rumus S_match adaptif.
 */
export async function findTop5Matches(sourceReportId: string) {
  const source = await prisma.report.findUnique({
    where: { id: sourceReportId },
    include: {
      room: { include: { floor: true } },
    },
  });

  if (!source || source.vectorStatus !== 'COMPLETED') {
    return [];
  }

  const targetType = source.type === ReportType.LOST ? 'FOUND' : 'LOST';
  const hasPhoto = Boolean(source.publicImgUrl);

  // Ambil 20 kandidat teratas berdasarkan kemiripan kosinus (1 - cosine_distance)
  const candidates = await prisma.$queryRaw<CandidateRow[]>`
    SELECT
      r.id,
      r.title,
      r.category::text AS category,
      r.description,
      r."custodyStatus"::text AS "custodyStatus",
      r."publicImgUrl",
      r."incidentTime",
      rm.id AS "roomId",
      rm.name AS "roomName",
      fl.id AS "floorId",
      fl.number AS "floorNumber",
      bl.id AS "buildingId",
      bl.name AS "buildingName",
      crm.name AS "custodyRoomName",
      (1 - (r.embedding <=> src.embedding))::float AS "cosineSim"
    FROM "Report" r
    JOIN "Report" src ON src.id = ${sourceReportId}
    JOIN "Room" rm ON rm.id = r."roomId"
    JOIN "Floor" fl ON fl.id = rm."floorId"
    JOIN "Building" bl ON bl.id = fl."buildingId"
    LEFT JOIN "Room" crm ON crm.id = r."custodyRoomId"
    WHERE r.type = ${targetType}::"ReportType"
      AND r."userId" <> src."userId"
      AND r.status = 'OPEN'
      AND r."vectorStatus" = 'COMPLETED'
      AND r.embedding IS NOT NULL
      AND (
        r.category = src.category
        OR src.category = 'LAINNYA'::"ItemCategory"
        OR r.category = 'LAINNYA'::"ItemCategory"
      )
    ORDER BY r.embedding <=> src.embedding ASC
    LIMIT 20
  `;

  // Pembobotan adaptif sesuai FR-04.3
  const weights = hasPhoto
    ? { img: 0.4, txt: 0.3, loc: 0.2, time: 0.1 }
    : { img: 0.0, txt: 0.55, loc: 0.3, time: 0.15 };

  const MIN_COSINE_SIM = 0.35;
  const relevantCandidates = candidates.filter((cand) => cand.cosineSim >= MIN_COSINE_SIM);

  const scored = relevantCandidates.map((cand) => {
    // Pada ruang vektor gabungan OpenCLIP/SigLIP, cosineSim merepresentasikan kemiripan semantik citra-teks
    const sSemantic = Math.max(0, Math.min(1, cand.cosineSim));
    const sImg = hasPhoto ? sSemantic : 0;
    const sTxt = sSemantic;
    const sLoc = computeLocationScore(
      {
        roomId: source.roomId,
        floorId: source.room.floorId,
        buildingId: source.room.floor.buildingId,
      },
      {
        roomId: cand.roomId,
        floorId: cand.floorId,
        buildingId: cand.buildingId,
      }
    );
    const sTime = computeTimeScore(source.incidentTime, new Date(cand.incidentTime));

    const sMatch =
      weights.img * sImg +
      weights.txt * sTxt +
      weights.loc * sLoc +
      weights.time * sTime;

    return {
      reportId: cand.id,
      title: cand.title,
      category: cand.category,
      description: cand.description,
      custodyStatus: cand.custodyStatus,
      publicImgUrl: cand.publicImgUrl,
      incidentTime: cand.incidentTime,
      location: `${cand.buildingName} - Lt. ${cand.floorNumber} (${cand.roomName})`,
      custodyLocation: cand.custodyRoomName,
      matchScore: Number((sMatch * 100).toFixed(1)), // Persentase 0 - 100%
    };
  });

  // Urutkan skor tertinggi dan kembalikan Top-5 Matches
  return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);
}