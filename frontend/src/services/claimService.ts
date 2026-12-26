import { apiJson, isNetworkError } from './apiClient'
import { mapBackendCategory } from './reportService'
import type { ClaimStatus, ClaimTicket, LostFoundItem } from '../types/lostFound'

export interface SubmitClaimRequest {
  item: LostFoundItem
  answer: string
  proofNote?: string
}

export interface RegenerateOtpResponse {
  otpCode: string
  ttlSeconds: number
  qrTicketToken?: string
}

export interface ReportIncomingClaim {
  id: string
  challengeAnswer: string
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'COMPLETED'
  createdAt: string
  handedOverAt: string | null
  claimant: { id: string; name: string; nimNip: string | null }
}

interface BackendClaimRow {
  id: string
  reportId: string
  challengeAnswer: string
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'COMPLETED'
  qrTicketToken?: string | null
  createdAt: string
  report?: {
    id: string
    title: string
    type: 'FOUND' | 'LOST'
    category: string
    custodyStatus: 'DITITIPKAN_POS' | 'DIBAWA_PENEMU' | null
    finderContact: string | null
    publicImgUrl: string | null
    status: string
    room?: { name: string; floor: { number: number; building: { name: string } } }
    custodyRoom?: { name: string; isSecurity: boolean } | null
  }
}

interface BackendTicketResponse {
  claimId: string
  qrTicketToken: string | null
  otp: string | null
  expiresInSeconds: number
  expired: boolean
}

const FALLBACK_IMAGE = ''

function mapClaimStatus(status: BackendClaimRow['status']): {
  status: ClaimStatus
  label: string
} {
  switch (status) {
    case 'VERIFIED':
      return { status: 'ready_for_pickup', label: 'Siap Diambil di Pos' }
    case 'COMPLETED':
      return { status: 'completed', label: 'Serah Terima Selesai' }
    case 'REJECTED':
      return { status: 'cancelled', label: 'Ditolak Petugas' }
    default:
      return { status: 'waiting_review', label: 'Menunggu Verifikasi Petugas' }
  }
}

function buildTimeline(status: ClaimStatus): ClaimTicket['timeline'] {
  const verifiedDone = status === 'ready_for_pickup' || status === 'completed'
  const completedDone = status === 'completed'
  return [
    {
      step: 1,
      title: 'Klaim Diajukan',
      desc: 'Jawaban ciri rahasia dikirim untuk verifikasi petugas/penemu.',
      isDone: true,
      isCurrent: false,
    },
    {
      step: 2,
      title: 'Verifikasi Kepemilikan',
      desc: verifiedDone
        ? 'Terverifikasi. Tunjukkan QR & OTP saat serah terima.'
        : 'Menunggu validasi penemu atau petugas pos.',
      isDone: verifiedDone,
      isCurrent: status === 'waiting_review',
    },
    {
      step: 3,
      title: 'Selesai',
      desc: 'Serah terima fisik tervalidasi QR/OTP.',
      isDone: completedDone,
      isCurrent: status === 'ready_for_pickup',
    },
  ]
}

/**
 * Cryptographically strong random integer in [min, maxExclusive) using Web Crypto API.
 */
export function secureRandomInt(min: number, maxExclusive: number): number {
  const range = maxExclusive - min
  const array = new Uint32Array(1)
  const limit = Math.floor(0xffffffff / range) * range
  let value: number
  do {
    crypto.getRandomValues(array)
    value = array[0]
  } while (value >= limit)
  return min + (value % range)
}

export async function submitClaimChallenge({
  item,
  answer,
  proofNote,
}: SubmitClaimRequest): Promise<ClaimTicket> {
  const challengeAnswer = proofNote ? `${answer} (Bukti: ${proofNote})` : answer

  try {
    const res = await apiJson<{ data: BackendClaimRow }>(
      `/reports/${encodeURIComponent(item.id)}/claims`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeAnswer }),
      }
    )

    const isPosSatpam = item.custody === 'pos_satpam'
    return {
      id: res.data.id,
      reportId: res.data.reportId,
      ticketNumber: `SK-${res.data.id.slice(0, 8).toUpperCase()}`,
      itemTitle: item.title,
      itemCategory: item.category,
      categoryLabel: item.categoryLabel,
      itemImageUrl: item.imageUrl,
      posLocation: isPosSatpam
        ? item.locationDetail.split('•')[0].trim() || 'Pos Satpam Kampus'
        : 'Masih Dibawa Penemu (Area Kampus)',
      status: 'waiting_review',
      statusLabel: 'Menunggu Verifikasi Petugas',
      otpCode: '------',
      createdAt: res.data.createdAt,
      pickupDeadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      matchedSecretFeature: challengeAnswer,
      timeline: buildTimeline('waiting_review'),
    }
  } catch (err) {
    // Only fall back to local demo ticket in explicit offline demo mode
    if (import.meta.env.VITE_OFFLINE_DEMO !== 'true' || !isNetworkError(err)) {
      throw err
    }

    const isPosSatpam = item.custody === 'pos_satpam'
    const randomNum = secureRandomInt(1000, 10000)
    return {
      id: `TKT-${randomNum}`,
      ticketNumber: `SK-2026-${randomNum}`,
      itemTitle: item.title,
      itemCategory: item.category,
      categoryLabel: item.categoryLabel,
      itemImageUrl: item.imageUrl,
      posLocation: isPosSatpam
        ? item.locationDetail.split('•')[0].trim() || 'Pos Satpam Kampus'
        : 'Masih Dibawa Penemu (Area Kampus)',
      status: 'waiting_review',
      statusLabel: 'Menunggu Verifikasi Petugas',
      otpCode: '------',
      createdAt: new Date().toISOString(),
      pickupDeadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      matchedSecretFeature: challengeAnswer,
      timeline: buildTimeline('waiting_review'),
    }
  }
}

export async function fetchMyClaimsFromApi(): Promise<ClaimTicket[]> {
  const res = await apiJson<{ data: BackendClaimRow[] }>('/claims/mine')
  return Promise.all(
    res.data.map(async (claim) => {
      const mapped = mapClaimStatus(claim.status)
      const cat = mapBackendCategory(claim.report?.category || 'LAINNYA')
      let otpCode = '------'
      let qrTicketToken = claim.qrTicketToken ?? undefined
      let otpExpiresInSeconds: number | undefined

      if (claim.status === 'VERIFIED') {
        try {
          const ticket = await apiJson<BackendTicketResponse>(
            `/claims/${encodeURIComponent(claim.id)}/ticket`
          )
          otpCode = ticket.otp ?? '------'
          qrTicketToken = ticket.qrTicketToken ?? qrTicketToken
          otpExpiresInSeconds = ticket.expiresInSeconds
        } catch {
          // Keep placeholder OTP if ticket fetch temporarily fails
        }
      }

      const isPos = claim.report?.custodyStatus !== 'DIBAWA_PENEMU'
      const posLocation = isPos
        ? claim.report?.custodyRoom?.name || 'Pos Satpam Kampus'
        : claim.report?.finderContact
          ? `Dibawa Penemu (${claim.report.finderContact})`
          : 'Masih Dibawa Penemu'

      return {
        id: claim.id,
        reportId: claim.reportId,
        ticketNumber: `SK-${claim.id.slice(0, 8).toUpperCase()}`,
        qrTicketToken,
        otpExpiresInSeconds,
        itemTitle: claim.report?.title || 'Barang Klaim',
        itemCategory: cat.id,
        categoryLabel: cat.label,
        itemImageUrl: claim.report?.publicImgUrl || FALLBACK_IMAGE,
        posLocation,
        status: mapped.status,
        statusLabel: mapped.label,
        otpCode,
        createdAt: claim.createdAt,
        pickupDeadline: new Date(Date.parse(claim.createdAt) + 3 * 86400_000).toLocaleDateString('id-ID'),
        matchedSecretFeature: claim.challengeAnswer,
        timeline: buildTimeline(mapped.status),
      }
    })
  )
}

export async function regenerateClaimOtp(ticketId: string): Promise<RegenerateOtpResponse> {
  try {
    const res = await apiJson<{
      otp: string
      expiresInSeconds: number
      qrTicketToken: string
    }>(`/claims/${encodeURIComponent(ticketId)}/otp/refresh`, {
      method: 'POST',
    })
    return {
      otpCode: res.otp,
      ttlSeconds: res.expiresInSeconds,
      qrTicketToken: res.qrTicketToken,
    }
  } catch (err) {
    if (import.meta.env.VITE_OFFLINE_DEMO !== 'true' || !isNetworkError(err)) throw err
    return {
      otpCode: String(secureRandomInt(100000, 1000000)),
      ttlSeconds: 300,
    }
  }
}

export async function cancelPendingClaim(claimId: string): Promise<void> {
  try {
    await apiJson(`/claims/${encodeURIComponent(claimId)}`, { method: 'DELETE' })
  } catch (err) {
    if (import.meta.env.VITE_OFFLINE_DEMO !== 'true' || !isNetworkError(err)) {
      throw err
    }
  }
}

export async function fetchReportClaims(reportId: string): Promise<ReportIncomingClaim[]> {
  const res = await apiJson<{ data: ReportIncomingClaim[] }>(
    `/reports/${encodeURIComponent(reportId)}/claims`
  )
  return res.data
}

export async function verifyReportClaim(
  claimId: string,
  decision: 'APPROVE' | 'REJECT'
): Promise<void> {
  await apiJson(`/claims/${encodeURIComponent(claimId)}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  })
}

export interface PosQueueItem {
  id: string
  status: 'PENDING' | 'VERIFIED'
  challengeAnswer: string
  secretFeatureMatch?: boolean | null
  createdAt: string
  claimant: { id: string; name: string; nimNip: string | null }
  report: {
    id: string
    title: string
    category: string
    publicImgUrl: string | null
    hasPrivateImage: boolean
    status: string
    createdAt: string
    custodyRoom: {
      id: string
      name: string
      floor: { number: number; building: { name: string } }
    } | null
  }
}

export async function fetchPosClaimQueue(params?: {
  status?: 'PENDING' | 'VERIFIED'
  roomId?: string
}): Promise<PosQueueItem[]> {
  const qs = new URLSearchParams()
  if (params?.status) qs.set('status', params.status)
  if (params?.roomId) qs.set('roomId', params.roomId)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const res = await apiJson<{ data: PosQueueItem[] }>(`/claims/pos-queue${suffix}`)
  return res.data
}

export async function fetchReportPrivateImageUrl(
  reportId: string
): Promise<{ signedUrl: string; expiresInSeconds: number }> {
  return apiJson<{ signedUrl: string; expiresInSeconds: number }>(
    `/reports/${encodeURIComponent(reportId)}/private-image`
  )
}

export async function verifyHandoverOtp(payload: {
  qrTicketToken?: string
  claimId?: string
  otp: string
}): Promise<{ message: string }> {
  return apiJson<{ message: string }>('/claims/handover/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}
