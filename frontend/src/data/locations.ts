// Master data titik lokasi kampus (hierarki: Gedung -> Lantai -> Ruangan).
// Satu baris = satu titik QR checkpoint. `id` itulah yang ditulis di stiker QR.
//
// FORMAT QR RESMI : SUKAKETEMU:LOC-xxx   (contoh: SUKAKETEMU:LOC-003)
// ATURAN ID       : ID tidak boleh dipakai ulang. Kalau sebuah lokasi dihapus,
//                   nomornya dibiarkan kosong (jangan diberikan ke lokasi lain).
//                   Lokasi baru selalu memakai nomor berikutnya yang belum pernah ada.

export interface CampusLocation {
  id: string
  gedung: string
  lantai: string
  ruangan: string
}

export const CAMPUS_LOCATIONS: CampusLocation[] = [
  { id: 'LOC-001', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Lobby' },
  { id: 'LOC-002', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Pos Satpam' },
  { id: 'LOC-003', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 101' },
  { id: 'LOC-004', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 102' },
  { id: 'LOC-005', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 103' },
  { id: 'LOC-006', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 104' },
  { id: 'LOC-010', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 105 (Teatrikal)' },
  { id: 'LOC-011', gedung: 'FST (Saintek)', lantai: 'Lantai 1', ruangan: 'Ruang 106 (R. Jurnal)' },
  { id: 'LOC-007', gedung: 'FST (Saintek)', lantai: 'Lantai 2', ruangan: 'Kantin' },
  { id: 'LOC-008', gedung: 'FST (Saintek)', lantai: 'Lantai 2', ruangan: 'Ruang Dosen' },
  { id: 'LOC-009', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Mushola' },
  { id: 'LOC-012', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 300' },
  { id: 'LOC-013', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 301' },
  { id: 'LOC-014', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 302' },
  { id: 'LOC-015', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 303' },
  { id: 'LOC-016', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 304' },
  { id: 'LOC-017', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 305' },
  { id: 'LOC-018', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 306' },
  { id: 'LOC-019', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 307' },
  { id: 'LOC-020', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 308' },
  { id: 'LOC-021', gedung: 'FST (Saintek)', lantai: 'Lantai 3', ruangan: 'Ruang 309' },
  { id: 'LOC-022', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 401' },
  { id: 'LOC-023', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 402' },
  { id: 'LOC-024', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 403' },
  { id: 'LOC-025', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 404' },
  { id: 'LOC-026', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 405' },
  { id: 'LOC-027', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 406' },
  { id: 'LOC-028', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 407' },
  { id: 'LOC-029', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 408' },
  { id: 'LOC-030', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 409' },
  { id: 'LOC-031', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 410' },
  { id: 'LOC-032', gedung: 'FST (Saintek)', lantai: 'Lantai 4', ruangan: 'Ruang 411' },
]

export function findLocationById(id: string): CampusLocation | undefined {
  return CAMPUS_LOCATIONS.find((loc) => loc.id === id)
}

// --- Fungsi bantu untuk dropdown bertingkat (Gedung -> Lantai -> Ruangan) ---

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

export function getGedungList(): string[] {
  return unique(CAMPUS_LOCATIONS.map((loc) => loc.gedung))
}

export function getLantaiList(gedung: string): string[] {
  return unique(
    CAMPUS_LOCATIONS.filter((loc) => loc.gedung === gedung).map((loc) => loc.lantai)
  )
}

export function getRuanganList(gedung: string, lantai: string): string[] {
  return CAMPUS_LOCATIONS.filter(
    (loc) => loc.gedung === gedung && loc.lantai === lantai
  ).map((loc) => loc.ruangan)
}

// --- Format payload QR resmi ---

export const QR_PREFIX = 'SUKAKETEMU:'

// Teks yang dicetak ke dalam stiker QR untuk sebuah lokasi.
export function buildLocationQrPayload(id: string): string {
  return `${QR_PREFIX}${id}`
}

// Membaca hasil scan. Mengembalikan lokasinya, atau undefined jika
// bukan QR SukaKetemu / ID-nya tidak ada di master data.
export function parseLocationQr(text: string): CampusLocation | undefined {
  const raw = text.trim()
  if (!raw.startsWith(QR_PREFIX)) return undefined
  return findLocationById(raw.slice(QR_PREFIX.length))
}
