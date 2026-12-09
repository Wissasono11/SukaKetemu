import type {
  LostFoundItem,
  ItemCategory,
  PosSatpamInfo,
  ClaimTicket,
  AiMatchItem,
  FilterCriteria,
  UserReportItem,
} from '../types/lostFound'

export const INITIAL_ITEMS: LostFoundItem[] = [
  {
    id: '1',
    title: 'TWS Soundcore R50i',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    imageAlt: 'Matte black wireless earbud case on academic desk',
    custody: 'pos_satpam',
    posId: 'pos-fst-lobby',
    locationDetail: 'Pos Utama FST • 12m lalu',
    reportedDate: '2026-11-21T19:25:00',
  },
  {
    id: '2',
    title: 'KTM Mahasiswa FST',
    category: 'dokumen',
    categoryLabel: 'Dokumen/KTM',
    imageUrl: '',
    imageAlt: 'Kartu Tanda Mahasiswa di meja kampus',
    custody: 'dibawa_penemu',
    locationDetail: 'Dibawa Penemu • R. 304',
    reportedDate: '2026-11-21T18:50:00',
    isPrivacySensitive: true,
    privacyReason: 'Privasi UU PDP',
  },
  {
    id: '3',
    title: 'Tumbler Hitam Matte',
    category: 'botol',
    categoryLabel: 'Botol Minum',
    imageUrl: '',
    imageAlt: 'Tumbler stainless steel matte di lab kampus',
    custody: 'pos_satpam',
    posId: 'pos-lab-terpadu',
    locationDetail: 'Pos Lab Terpadu • 1j lalu',
    reportedDate: '2026-11-21T18:30:00',
  },
  {
    id: '4',
    title: 'Dompet Kulit Cokelat',
    category: 'tas',
    categoryLabel: 'Tas/Dompet',
    imageUrl: '',
    imageAlt: 'Dompet lipat kulit cokelat di lobi fakultas',
    custody: 'dibawa_penemu',
    locationDetail: 'Lobi Lt. 1 FST • 2j lalu',
    reportedDate: '2026-11-21T17:30:00',
  },
  {
    id: '5',
    title: 'Mukena Parasut Khaki',
    category: 'ibadah',
    categoryLabel: 'Perlengkapan Ibadah',
    imageUrl: '',
    imageAlt: 'Tas mukena parasut di musholla lantai 2',
    custody: 'pos_satpam',
    posId: 'pos-fst-lobby',
    locationDetail: 'Musholla Lt. 2 FST • Kemarin',
    reportedDate: '2026-11-20T14:30:00',
  },
  {
    id: '6',
    title: 'Kalkulator Casio FX-991EX',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    imageAlt: 'Kalkulator ilmiah saintifik di meja praktikum',
    custody: 'pos_satpam',
    posId: 'pos-fst-lobby',
    locationDetail: 'Lab Fisika Dasar • 2h lalu',
    reportedDate: '2026-11-19T11:00:00',
  },
  {
    id: '7',
    title: 'Kunci Motor Honda Vario',
    category: 'lainnya',
    categoryLabel: 'Kunci & Aksesoris',
    imageUrl: '',
    imageAlt: 'Kunci kontak motor dengan gantungan pita hitam',
    custody: 'pos_satpam',
    posId: 'pos-gerbang-barat',
    locationDetail: 'Pos Gerbang Barat • 3h lalu',
    reportedDate: '2026-11-18T09:00:00',
  },
  {
    id: '8',
    title: 'Flashdisk Kingston 64GB',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    imageAlt: 'Flashdisk USB metal perak di meja lab komputer',
    custody: 'pos_satpam',
    posId: 'pos-lab-terpadu',
    locationDetail: 'Lab Terpadu Lt. 3 • 5h lalu',
    reportedDate: '2026-11-16T14:30:00',
  },
  {
    id: '9',
    title: 'Jaket Hoodie Hitam FST',
    category: 'tas',
    categoryLabel: 'Pakaian & Tas',
    imageUrl: '',
    imageAlt: 'Jaket hoodie hitam tertinggal di kursi kuliah',
    custody: 'dibawa_penemu',
    locationDetail: 'R. Kuliah 202 • 12h lalu',
    reportedDate: '2026-11-09T11:00:00',
  }
]

export const CATEGORIES: { id: ItemCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'elektronik', label: 'Elektronik' },
  { id: 'dokumen', label: 'Dokumen/KTM' },
  { id: 'botol', label: 'Botol Minum' },
  { id: 'tas', label: 'Tas/Dompet' },
  { id: 'ibadah', label: 'Perlengkapan Ibadah' },
  { id: 'lainnya', label: 'Lainnya' },
]

export const POS_SATPAM_LIST: PosSatpamInfo[] = [
  {
    id: 'pos-fst-lobby',
    name: 'Pos Satpam Utama Lobby FST',
    code: 'QR-FST-01',
    location: 'Lantai 1, Lobby Fakultas Sains & Teknologi',
    officer: 'Bpk. Agus Santoso',
    shift: 'Shift Pagi (07.00 - 15.00 WIB)',
    storedItemsCount: 6,
    operatingHours: '07.00 - 21.00 WIB',
  },
  {
    id: 'pos-gerbang-barat',
    name: 'Pos Satpam Gerbang Barat',
    code: 'QR-FST-02',
    location: 'Gerbang Masuk Barat UIN Sunan Kalijaga',
    officer: 'Bpk. Bambang Triyono',
    shift: 'Shift Siang (14.00 - 22.00 WIB)',
    storedItemsCount: 2,
    operatingHours: '24 Jam Operasional',
  },
  {
    id: 'pos-lab-terpadu',
    name: 'Pos Satpam Gedung Lab Terpadu',
    code: 'QR-FST-03',
    location: 'Selasar Barat Lab Sains & Komputer',
    officer: 'Bpk. Hendra Saputra',
    shift: 'Shift Pagi (07.00 - 15.00 WIB)',
    storedItemsCount: 4,
    operatingHours: '07.30 - 18.00 WIB',
  },
]

export const INITIAL_CLAIM_TICKETS: ClaimTicket[] = [
  {
    id: 'ticket-1',
    ticketNumber: 'CLM-FST-8821',
    itemTitle: 'Kalkulator Casio FX-991EX Abu-abu',
    itemCategory: 'elektronik',
    categoryLabel: 'Elektronik',
    itemImageUrl: '',
    posLocation: 'Pos Satpam Utama Lobby FST',
    status: 'ready_for_pickup',
    statusLabel: 'Siap Diambil di Pos',
    otpCode: '582194',
    createdAt: 'Hari ini, 10:15 WIB',
    pickupDeadline: 'Besok, 21:00 WIB',
    matchedSecretFeature: 'Stiker logo HIMATIF di dalam penutup baterai',
    timeline: [
      {
        step: 1,
        title: 'Klaim Diajukan',
        desc: 'Hari ini, 10:15 WIB oleh Bayu Wicaksono',
        isDone: true,
        isCurrent: false,
      },
      {
        step: 2,
        title: 'Verifikasi Ciri Rahasia',
        desc: 'Cocok 100% dengan data temuan satpam',
        isDone: true,
        isCurrent: false,
      },
      {
        step: 3,
        title: 'Pengambilan Fisik',
        desc: 'Menunggu kedatangan Anda di Pos Satpam Utama',
        isDone: false,
        isCurrent: true,
      },
    ],
  },
  {
    id: 'ticket-2',
    ticketNumber: 'CLM-FST-7104',
    itemTitle: 'Tumbler Stainless Hitam Matte',
    itemCategory: 'botol',
    categoryLabel: 'Botol Minum',
    itemImageUrl: '',
    posLocation: 'Pos Satpam Gedung Lab Terpadu',
    status: 'completed',
    statusLabel: 'Selesai Diserahterimakan',
    otpCode: '319048',
    createdAt: '3 hari yang lalu',
    pickupDeadline: 'Sudah Diambil',
    matchedSecretFeature: 'Goresan kecil di dekat tutup botol',
    timeline: [
      {
        step: 1,
        title: 'Klaim Diajukan',
        desc: '18 Nov 2026, 09:20 WIB',
        isDone: true,
        isCurrent: false,
      },
      {
        step: 2,
        title: 'Verifikasi Ciri Rahasia',
        desc: 'Telah divalidasi oleh Pak Hendra',
        isDone: true,
        isCurrent: false,
      },
      {
        step: 3,
        title: 'Diserahterimakan',
        desc: 'Telah diserahkan fisik pada 18 Nov 2026, 14:10 WIB',
        isDone: true,
        isCurrent: false,
      },
    ],
  },
]

export const INITIAL_AI_MATCHES: AiMatchItem[] = [
  {
    id: 'aimatch-1',
    lostReportId: 'my-rep-1',
    rank: 1,
    lostItemTitle: 'TWS Soundcore R50i Hitam',
    lostItemDescription: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    lostItemImageUrl: '',
    hasReferencePhoto: false,
    foundItemId: '1',
    foundItemTitle: 'TWS Soundcore Hitam Ditemukan di Musholla',
    foundItemCategory: 'elektronik',
    foundItemCategoryLabel: 'Elektronik',
    foundItemImageUrl: '',
    foundLocation: 'Musholla Lantai 2 FST',
    custody: 'pos_satpam',
    custodyPos: 'Pos Satpam Utama Lobby FST',
    matchScore: 94,
    timeAgo: 'Ditemukan 2 jam lalu',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'visual',
        factor: 'Kemiripan Foto',
        description: 'Bentuk case oval matte & warna hitam identik',
        weightPercent: 40,
        scorePercent: 98,
      },
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Merek Soundcore & warna hitam sesuai laporan',
        weightPercent: 30,
        scorePercent: 92,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Musholla Lt. 2 FST sejalur dengan area laporan hilang',
        weightPercent: 20,
        scorePercent: 90,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Dilaporkan 2 jam setelah perkiraan waktu hilang',
        weightPercent: 10,
        scorePercent: 92,
      },
    ],
  },
  {
    id: 'aimatch-2',
    lostReportId: 'my-rep-1',
    rank: 2,
    lostItemTitle: 'TWS Soundcore R50i Hitam',
    lostItemDescription: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    lostItemImageUrl: '',
    hasReferencePhoto: false,
    foundItemId: 'found-earbud-2',
    foundItemTitle: 'Earphone Wireless Hitam Tanpa Case',
    foundItemCategory: 'elektronik',
    foundItemCategoryLabel: 'Elektronik',
    foundItemImageUrl: '',
    foundLocation: 'Selasar Depan Lab Komputer 3',
    custody: 'pos_satpam',
    custodyPos: 'Pos Satpam Gedung Lab Terpadu',
    matchScore: 76,
    timeAgo: 'Ditemukan kemarin sore',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'visual',
        factor: 'Kemiripan Foto',
        description: 'Warna hitam serupa namun bentuk unit berbeda',
        weightPercent: 40,
        scorePercent: 75,
      },
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Kategori earphone wireless hitam sesuai',
        weightPercent: 30,
        scorePercent: 74,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Selasar Lab Komputer masih dalam area FST',
        weightPercent: 20,
        scorePercent: 80,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Selisih waktu temuan 1 hari',
        weightPercent: 10,
        scorePercent: 78,
      },
    ],
  },
  {
    id: 'aimatch-3',
    lostReportId: 'my-rep-1',
    rank: 3,
    lostItemTitle: 'TWS Soundcore R50i Hitam',
    lostItemDescription: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    lostItemImageUrl: '',
    hasReferencePhoto: false,
    foundItemId: 'found-case-3',
    foundItemTitle: 'Casing Earphone Hitam Dibawa Penemu',
    foundItemCategory: 'elektronik',
    foundItemCategoryLabel: 'Elektronik',
    foundItemImageUrl: '',
    foundLocation: 'Meja Diskusi Kantin Saintek (Area FST)',
    custody: 'dibawa_penemu',
    matchScore: 64,
    timeAgo: 'Ditemukan 2 hari lalu',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'visual',
        factor: 'Kemiripan Foto',
        description: 'Dimensi case sedikit lebih pipih dari Soundcore R50i',
        weightPercent: 40,
        scorePercent: 58,
      },
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Sama-sama casing earphone warna hitam',
        weightPercent: 30,
        scorePercent: 68,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Area Kantin Saintek dekat gedung FST',
        weightPercent: 20,
        scorePercent: 70,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Ditemukan 2 hari lalu',
        weightPercent: 10,
        scorePercent: 62,
      },
    ],
  },
  {
    id: 'aimatch-4',
    lostReportId: 'my-rep-1',
    rank: 4,
    lostItemTitle: 'TWS Soundcore R50i Hitam',
    lostItemDescription: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    lostItemImageUrl: '',
    hasReferencePhoto: false,
    foundItemId: 'found-earbud-4',
    foundItemTitle: 'Earbud Kiri Warna Gelap di R. 103',
    foundItemCategory: 'elektronik',
    foundItemCategoryLabel: 'Elektronik',
    foundItemImageUrl: '',
    foundLocation: 'Ruang Kuliah 103 FST',
    custody: 'pos_satpam',
    custodyPos: 'Pos Satpam Utama Lobby FST',
    matchScore: 55,
    timeAgo: 'Ditemukan 3 hari lalu',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'visual',
        factor: 'Kemiripan Foto',
        description: 'Hanya satu unit earbud tanpa kotak pengisi daya',
        weightPercent: 40,
        scorePercent: 50,
      },
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Earbud hitam di ruang kuliah FST',
        weightPercent: 30,
        scorePercent: 58,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Gedung FST Lantai 1',
        weightPercent: 20,
        scorePercent: 62,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Ditemukan 3 hari lalu',
        weightPercent: 10,
        scorePercent: 50,
      },
    ],
  },
  {
    id: 'aimatch-5',
    lostReportId: 'my-rep-1',
    rank: 5,
    lostItemTitle: 'TWS Soundcore R50i Hitam',
    lostItemDescription: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    lostItemImageUrl: '',
    hasReferencePhoto: false,
    foundItemId: 'found-pouch-5',
    foundItemTitle: 'Pouch Mini Aksesoris Hitam',
    foundItemCategory: 'elektronik',
    foundItemCategoryLabel: 'Elektronik',
    foundItemImageUrl: '',
    foundLocation: 'Parkiran Barat FST',
    custody: 'pos_satpam',
    custodyPos: 'Pos Satpam Gerbang Barat',
    matchScore: 46,
    timeAgo: 'Ditemukan 4 hari lalu',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'visual',
        factor: 'Kemiripan Foto',
        description: 'Warna hitam serupa, bentuk wadah berbeda',
        weightPercent: 40,
        scorePercent: 40,
      },
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Aksesoris elektronik ukuran saku',
        weightPercent: 30,
        scorePercent: 48,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Area Gerbang Barat FST',
        weightPercent: 20,
        scorePercent: 55,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Ditemukan 4 hari lalu',
        weightPercent: 10,
        scorePercent: 45,
      },
    ],
  },
  {
    id: 'aimatch-6',
    lostReportId: 'my-rep-4',
    rank: 1,
    lostItemTitle: 'KTM Mahasiswa FST (An. Bayu)',
    lostItemDescription: 'Kartu Tanda Mahasiswa FST UIN Sunan Kalijaga dengan sampul plastik bening.',
    hasReferencePhoto: false,
    foundItemId: '2',
    foundItemTitle: 'KTM Mahasiswa FST',
    foundItemCategory: 'dokumen',
    foundItemCategoryLabel: 'Dokumen/KTM',
    foundItemImageUrl: '',
    isPrivacySensitive: true,
    foundLocation: 'Ruang Kuliah 304 FST',
    custody: 'dibawa_penemu',
    matchScore: 89,
    timeAgo: 'Ditemukan 45 menit lalu',
    status: 'unresolved',
    evidenceList: [
      {
        signal: 'text',
        factor: 'Kecocokan Deskripsi',
        description: 'Kata kunci "KTM Mahasiswa FST" & sampul bening cocok',
        weightPercent: 55,
        scorePercent: 92,
      },
      {
        signal: 'location',
        factor: 'Lokasi Sekitar',
        description: 'Ruang 304 berada di rute gedung laporan hilang',
        weightPercent: 30,
        scorePercent: 86,
      },
      {
        signal: 'time',
        factor: 'Waktu Kejadian',
        description: 'Dilaporkan < 1 jam setelah perkiraan waktu hilang',
        weightPercent: 15,
        scorePercent: 84,
      },
    ],
  },
]

export function filterLostFoundItems(
  items: LostFoundItem[],
  criteria: FilterCriteria,
  searchQuery: string = ''
): LostFoundItem[] {
  const q = searchQuery.trim().toLowerCase()
  const now = Date.now()

  return items.filter((item) => {
    if (item.status === 'selesai' || item.status === 'SELESAI') {
      return false
    }

    if (q) {
      const match =
        item.title.toLowerCase().includes(q) ||
        item.locationDetail.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      if (!match) return false
    }

    if (criteria.category !== 'all' && item.category !== criteria.category) {
      return false
    }

    if (criteria.custody !== 'all' && item.custody !== criteria.custody) {
      return false
    }

    if (criteria.posId !== 'all') {
      if (criteria.posId === 'dibawa_penemu') {
        if (item.custody !== 'dibawa_penemu') return false
      } else if (item.posId !== criteria.posId) {
        return false
      }
    }

    if (criteria.dateRange !== 'all' && item.reportedDate) {
      const itemTime = new Date(item.reportedDate).getTime()
      const diffHours = (now - itemTime) / (1000 * 60 * 60)

      if (criteria.dateRange === 'today' && diffHours > 24) return false
      if (criteria.dateRange === '3days' && diffHours > 72) return false
      if (criteria.dateRange === '7days' && diffHours > 168) return false
      if (criteria.dateRange === '30days' && diffHours > 720) return false
    }

    return true
  })
}

export const MY_USER_REPORTS: UserReportItem[] = [
  {
    id: 'my-rep-1',
    type: 'lost',
    title: 'TWS Soundcore R50i Hitam',
    description: 'Earbud wireless case oval matte hitam, hilang sepulang kuliah di FST.',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    hasReferencePhoto: true,
    locationDetail: 'Hilang di sekitar Musholla Lt. 2 FST',
    reportedDate: 'Kemarin, 14:15 WIB',
    status: 'cocok_ai',
    statusLabel: '5 Kandidat AI Ditemukan',
    aiStatus: 'READY',
    aiMatchCount: 5,
  },
  {
    id: 'my-rep-4',
    type: 'lost',
    title: 'KTM Mahasiswa FST (An. Bayu)',
    description: 'Kartu Tanda Mahasiswa FST UIN Sunan Kalijaga dengan sampul plastik bening.',
    category: 'dokumen',
    categoryLabel: 'Dokumen/KTM',
    hasReferencePhoto: false,
    locationDetail: 'Hilang di sekitar Ruang 304 FST',
    reportedDate: 'Hari ini, 10:20 WIB',
    status: 'cocok_ai',
    statusLabel: '1 Kandidat AI (Mode Teks)',
    aiStatus: 'READY',
    aiMatchCount: 1,
  },
  {
    id: 'my-rep-5',
    type: 'lost',
    title: 'Tumbler Hitam Polos 500ml',
    description: 'Tumbler stainless hitam tanpa pegangan, tertinggal di selasar lab.',
    category: 'botol',
    categoryLabel: 'Botol Minum',
    hasReferencePhoto: false,
    locationDetail: 'Lab Terpadu Lantai 2',
    reportedDate: 'Baru saja',
    status: 'mencari',
    statusLabel: 'Sedang Diproses Sistem',
    aiStatus: 'PENDING_VECTOR',
    aiMatchCount: 0,
  },
  {
    id: 'my-rep-2',
    type: 'found',
    title: 'Kalkulator Casio FX-991EX',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    locationDetail: 'Ditemukan di Lab Fisika Dasar',
    reportedDate: '19 Nov 2026, 11:00 WIB',
    status: 'dititipkan',
    statusLabel: 'Dititipkan di Pos Satpam',
    custody: 'pos_satpam',
    posName: 'Pos Satpam Utama Lobby FST',
  },
  {
    id: 'my-rep-3',
    type: 'lost',
    title: 'Flashdisk Sandisk 32GB Merah',
    category: 'elektronik',
    categoryLabel: 'Elektronik',
    imageUrl: '',
    locationDetail: 'Tertinggal di Lab Komputer 2',
    reportedDate: '12 Nov 2026, 09:30 WIB',
    status: 'selesai',
    statusLabel: 'Selesai / Sudah Diambil',
    aiStatus: 'READY',
  },
]

