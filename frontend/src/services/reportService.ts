import { apiJson } from './apiClient'
import { fetchLocationsHierarchy, fetchSecurityPosts } from './locationService'
import { INITIAL_ITEMS } from '../data/mockItems'
import type {
  AiMatchItem,
  ItemCategory,
  LostFoundItem,
  UserReportItem,
  UserReportStatus,
} from '../types/lostFound'

export interface CreateReportPayload {
  type: 'lost' | 'found'
  title: string
  category: string
  description: string
  location: {
    gedung: string
    lantai: string
    ruangan: string
  }
  roomId?: string
  custodyRoomId?: string
  qrCheckpointCode?: string
  custody?: 'pos_satpam' | 'dibawa_penemu'
  posId?: string
  secretFeatureQuestion?: string
  secretFeature?: string
  contactPhone?: string
  timeLost?: string
  photoFile?: File | null
  isPrivacyBlur?: boolean
}

export interface ReportSubmitResponse {
  success: boolean
  id: string
  message?: string
}

export interface UpdateMyReportPayload {
  title?: string
  description?: string | null
  category?: ItemCategory | string
  finderContact?: string | null
  status?: 'SELESAI'
}

const FE_TO_BE_CATEGORY: Record<string, string> = {
  elektronik: 'ELEKTRONIK',
  dokumen: 'DOKUMEN_KTM',
  tas: 'TAS_DOMPET',
  botol: 'BOTOL_MINUM',
  ibadah: 'PERLENGKAPAN_IBADAH',
  lainnya: 'LAINNYA',
}

const BE_TO_FE_CATEGORY: Record<string, { id: ItemCategory; label: string }> = {
  ELEKTRONIK: { id: 'elektronik', label: 'Elektronik' },
  DOKUMEN_KTM: { id: 'dokumen', label: 'Dokumen/KTM' },
  TAS_DOMPET: { id: 'tas', label: 'Tas/Dompet' },
  AKSESORIS_PRIBADI: { id: 'lainnya', label: 'Aksesoris Pribadi' },
  BOTOL_MINUM: { id: 'botol', label: 'Botol Minum' },
  PERLENGKAPAN_IBADAH: { id: 'ibadah', label: 'Perlengkapan Ibadah' },
  LAINNYA: { id: 'lainnya', label: 'Lainnya' },
}

const FALLBACK_IMAGE = ''

const ALLOWED_UPLOAD_MIME = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_UPLOAD_BYTES = 1.5 * 1024 * 1024

export function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Baru saja'
  const diffMs = Date.now() - Date.parse(isoDate)
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Baru saja'
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 60) return `${mins}m lalu`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}j lalu`
  return `${Math.floor(hours / 24)}h lalu`
}

export function mapBackendCategory(raw: string): { id: ItemCategory; label: string } {
  return BE_TO_FE_CATEGORY[raw] ?? { id: 'lainnya', label: 'Lainnya' }
}

interface BackendReportRow {
  id: string
  type: 'FOUND' | 'LOST'
  category: string
  title: string
  description: string | null
  incidentTime: string
  custodyStatus: 'DITITIPKAN_POS' | 'DIBAWA_PENEMU' | null
  secretFeatureQuestion?: string | null
  publicImgUrl: string | null
  status: 'OPEN' | 'IN_VERIFICATION' | 'READY_FOR_HANDOVER' | 'SELESAI'
  vectorStatus: 'PENDING_VECTOR' | 'COMPLETED'
  createdAt: string
  reporterAlias?: string
  room: {
    id: string
    name: string
    floor: { number: number; building: { id: string; code: string; name: string } }
  }
  custodyRoom: {
    id: string
    name: string
    isSecurity: boolean
    floor: { number: number; building: { name: string } }
  } | null
  _count?: { claims: number }
}

interface BackendMatchRow {
  reportId: string
  title: string
  category: string
  description: string | null
  custodyStatus: 'DITITIPKAN_POS' | 'DIBAWA_PENEMU' | null
  publicImgUrl: string | null
  incidentTime: string
  location: string
  custodyLocation: string | null
  matchScore: number
}

function toIsoIncidentTime(raw?: string): string | undefined {
  if (!raw) return undefined
  const parsed = Date.parse(raw)
  return Number.isNaN(parsed) ? undefined : new Date(parsed).toISOString()
}

export async function submitReport(payload: CreateReportPayload): Promise<ReportSubmitResponse> {
  if (payload.photoFile) {
    if (!ALLOWED_UPLOAD_MIME.has(payload.photoFile.type)) {
      throw new Error('Format foto tidak diizinkan. Gunakan JPG, PNG, atau WebP.')
    }
    if (payload.photoFile.size > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran foto melebihi batas maksimal 1,5 MB.')
    }
  }

  let resolvedRoomId = payload.roomId
  if (!resolvedRoomId) {
    const locations = await fetchLocationsHierarchy()
    const matched =
      locations.find((loc) => payload.qrCheckpointCode && loc.id === payload.qrCheckpointCode) ??
      locations.find(
        (loc) =>
          loc.gedung === payload.location.gedung &&
          loc.lantai === payload.location.lantai &&
          loc.ruangan === payload.location.ruangan
      ) ??
      locations.find((loc) => loc.roomId)
    resolvedRoomId = matched?.roomId
  }

  if (!resolvedRoomId) {
    throw new Error('Titik ruangan belum terhubung ke master lokasi server.')
  }

  let resolvedCustodyRoomId = payload.custodyRoomId
  if (payload.type === 'found' && payload.custody === 'pos_satpam' && !resolvedCustodyRoomId) {
    const posts = await fetchSecurityPosts()
    const matchedPost = posts.find(
      (p) => p.id === payload.posId || p.name === payload.posId || p.code === payload.posId
    )
    if (matchedPost && /^[0-9a-f-]{36}$/i.test(matchedPost.id)) {
      resolvedCustodyRoomId = matchedPost.id
    }
  }

  const formData = new FormData()
  formData.append('type', payload.type.toUpperCase())
  formData.append('category', FE_TO_BE_CATEGORY[payload.category] || 'LAINNYA')
  formData.append('title', payload.title)
  if (payload.description) formData.append('description', payload.description)
  formData.append('roomId', resolvedRoomId)

  const isoTime = toIsoIncidentTime(payload.timeLost)
  if (isoTime) formData.append('incidentTime', isoTime)

  if (payload.type === 'found') {
    formData.append(
      'custodyStatus',
      payload.custody === 'dibawa_penemu' ? 'DIBAWA_PENEMU' : 'DITITIPKAN_POS'
    )
    if (resolvedCustodyRoomId) formData.append('custodyRoomId', resolvedCustodyRoomId)
    if (payload.contactPhone) formData.append('finderContact', payload.contactPhone)
  } else {
    formData.append(
      'secretFeatureQuestion',
      payload.secretFeatureQuestion || 'Sebutkan ciri khusus milik pemilik barang ini'
    )
    if (payload.secretFeature) formData.append('secretFeatureAnswer', payload.secretFeature)
  }

  if (payload.photoFile) {
    formData.append('image', payload.photoFile)
    formData.append('isPrivacyBlur', String(Boolean(payload.isPrivacyBlur)))
  }

  const res = await apiJson<{ message?: string; data: { id: string } }>('/reports', {
    method: 'POST',
    body: formData,
  })

  return {
    success: true,
    id: res.data.id,
    message: res.message,
  }
}

export async function fetchPublicReports(): Promise<LostFoundItem[]> {
  try {
    const res = await apiJson<{ data: BackendReportRow[] }>('/reports?type=FOUND&limit=50')
    return res.data
      .filter((r) => r.status !== 'SELESAI')
      .map((r) => {
      const cat = mapBackendCategory(r.category)
      const isPos = r.custodyStatus !== 'DIBAWA_PENEMU'
      const locSummary = isPos && r.custodyRoom
        ? `${r.custodyRoom.name} • ${formatRelativeTime(r.createdAt)}`
        : `${r.room.floor.building.name} - ${r.room.name} • ${formatRelativeTime(r.createdAt)}`
      const isSensitive = r.category === 'DOKUMEN_KTM'
      return {
        id: r.id,
        title: r.title,
        category: cat.id,
        categoryLabel: cat.label,
        imageUrl: r.publicImgUrl || FALLBACK_IMAGE,
        imageAlt: r.title,
        custody: isPos ? 'pos_satpam' : 'dibawa_penemu',
        posId: r.custodyRoom?.id,
        locationDetail: locSummary,
        reportedDate: r.createdAt,
        isPrivacySensitive: isSensitive,
        privacyReason: isSensitive ? 'Privasi UU PDP' : undefined,
        secretFeatureQuestion: r.secretFeatureQuestion ?? null,
      }
    })
  } catch {
    return INITIAL_ITEMS
  }
}

function mapReportStatus(r: BackendReportRow): { status: UserReportStatus; label: string } {
  if (r.status === 'SELESAI') {
    return {
      status: 'selesai',
      label: r.type === 'LOST' ? 'Barang telah ditemukan' : 'Telah diserahterimakan',
    }
  }
  if (r.status === 'IN_VERIFICATION') return { status: 'cocok_ai', label: 'Dalam verifikasi klaim' }
  if (r.status === 'READY_FOR_HANDOVER') {
    return { status: 'dititipkan', label: 'Siap serah terima' }
  }
  if (r.custodyStatus === 'DITITIPKAN_POS') {
    return { status: 'dititipkan', label: 'Dititipkan di Pos' }
  }
  return {
    status: 'mencari',
    label: r.type === 'FOUND' ? 'Dipegang Penemu' : 'Sedang Dicari',
  }
}

export async function fetchMyReportsFromApi(): Promise<UserReportItem[]> {
  const res = await apiJson<{ data: BackendReportRow[] }>('/reports/mine')
  return res.data.map((r) => {
    const cat = mapBackendCategory(r.category)
    const mapped = mapReportStatus(r)
    return {
      id: r.id,
      type: r.type === 'FOUND' ? 'found' : 'lost',
      title: r.title,
      description: r.description ?? undefined,
      category: cat.id,
      categoryLabel: cat.label,
      imageUrl: r.publicImgUrl ?? undefined,
      hasReferencePhoto: Boolean(r.publicImgUrl),
      locationDetail: `${r.room.floor.building.name} - Lt. ${r.room.floor.number} (${r.room.name})`,
      reportedDate: r.createdAt,
      status: mapped.status,
      statusLabel: mapped.label,
      aiStatus: r.vectorStatus === 'COMPLETED' ? 'READY' : 'PENDING_VECTOR',
      custody: r.custodyStatus === 'DIBAWA_PENEMU' ? 'dibawa_penemu' : 'pos_satpam',
      posName: r.custodyRoom?.name,
    }
  })
}

export async function fetchMatchesForLostReports(
  lostReports: UserReportItem[]
): Promise<AiMatchItem[]> {
  const results = await Promise.all(
    lostReports.map(async (lost) => {
      try {
        const res = await apiJson<{ data: BackendMatchRow[] }>(
          `/reports/${encodeURIComponent(lost.id)}/matches`
        )
        return res.data.map((m, idx): AiMatchItem => {
          const cat = mapBackendCategory(m.category)
          const score = Math.round(m.matchScore)
          return {
            id: `${lost.id}:${m.reportId}`,
            lostReportId: lost.id,
            rank: idx + 1,
            lostItemTitle: lost.title,
            lostItemDescription: lost.description,
            lostItemImageUrl: lost.imageUrl,
            hasReferencePhoto: Boolean(lost.hasReferencePhoto),
            foundItemId: m.reportId,
            foundItemTitle: m.title,
            foundItemCategory: cat.id,
            foundItemCategoryLabel: cat.label,
            foundItemImageUrl: m.publicImgUrl || FALLBACK_IMAGE,
            isPrivacySensitive: m.category === 'DOKUMEN_KTM',
            foundLocation: m.location,
            custody: m.custodyStatus === 'DIBAWA_PENEMU' ? 'dibawa_penemu' : 'pos_satpam',
            custodyPos: m.custodyLocation ?? undefined,
            matchScore: score,
            timeAgo: formatRelativeTime(m.incidentTime),
            evidenceList: [
              {
                signal: 'visual',
                factor: 'Skor Gabungan AI & Konteks',
                description: 'Kecocokan vektor multimodal, lokasi, dan waktu kejadian.',
                weightPercent: 100,
                scorePercent: score,
              },
            ],
            status: 'unresolved',
          }
        })
      } catch {
        return []
      }
    })
  )
  return results.flat()
}

export async function updateMyReport(
  id: string,
  payload: UpdateMyReportPayload
): Promise<{ message?: string }> {
  const body: Record<string, unknown> = {}
  if (payload.title !== undefined) body.title = payload.title
  if (payload.description !== undefined) body.description = payload.description
  if (payload.category !== undefined) {
    body.category = FE_TO_BE_CATEGORY[payload.category] || payload.category
  }
  if (payload.finderContact !== undefined) body.finderContact = payload.finderContact
  if (payload.status !== undefined) body.status = payload.status

  return apiJson<{ message?: string }>(`/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function deleteMyReport(id: string): Promise<{ message?: string }> {
  return apiJson<{ message?: string }>(`/reports/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
