import { db, ensureDbSeeded } from '../db/offlineDb'
import type { ClaimTicket, UserReportItem, ItemCategory } from '../types/lostFound'
import { INITIAL_CLAIM_TICKETS, MY_USER_REPORTS } from '../data/mockItems'
import { fetchMyClaimsFromApi } from './claimService'
import { fetchMyReportsFromApi, type CreateReportPayload } from './reportService'

// Claim Tickets Persistence (API-first with Dexie offline fallback)
export async function getClaimTickets(): Promise<ClaimTicket[]> {
  try {
    const apiTickets = await fetchMyClaimsFromApi()
    await db.claimTickets.clear()
    if (apiTickets.length > 0) {
      await db.claimTickets.bulkPut(apiTickets)
    }
    return apiTickets
  } catch (err) {
    if (import.meta.env.VITE_OFFLINE_DEMO === 'true') {
      await ensureDbSeeded()
      const tickets = await db.claimTickets.toArray()
      return tickets.length > 0 ? tickets : INITIAL_CLAIM_TICKETS
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return await db.claimTickets.toArray()
    }
    throw err
  }
}

export async function saveClaimTicket(ticket: ClaimTicket): Promise<void> {
  await ensureDbSeeded()
  await db.claimTickets.put(ticket)
}

export async function updateClaimTicketStatus(
  ticketId: string,
  status: ClaimTicket['status'],
  statusLabel: string
): Promise<void> {
  await ensureDbSeeded()
  await db.claimTickets.update(ticketId, { status, statusLabel })
}

// User Reports Persistence (API-first with Dexie offline fallback)
export async function getMyReports(): Promise<UserReportItem[]> {
  try {
    const apiReports = await fetchMyReportsFromApi()
    await db.myReports.clear()
    if (apiReports.length > 0) {
      await db.myReports.bulkPut(apiReports)
    }
    return apiReports
  } catch (err) {
    if (import.meta.env.VITE_OFFLINE_DEMO === 'true') {
      await ensureDbSeeded()
      const reports = await db.myReports.toArray()
      return reports.length > 0
        ? reports.sort((a, b) => new Date(b.reportedDate).getTime() - new Date(a.reportedDate).getTime())
        : MY_USER_REPORTS
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = await db.myReports.toArray()
      return cached.sort((a, b) => new Date(b.reportedDate).getTime() - new Date(a.reportedDate).getTime())
    }
    throw err
  }
}

export async function addMyReportFromSubmission(
  payload: CreateReportPayload,
  generatedId?: string
): Promise<UserReportItem> {
  await ensureDbSeeded()

  const id = generatedId || `REP-${Date.now()}`
  const isPos = payload.custody === 'pos_satpam'

  // Map category to readable label
  const categoryLabels: Record<string, string> = {
    elektronik: 'Elektronik',
    dokumen: 'Dokumen/KTM',
    botol: 'Botol Minum',
    tas: 'Tas/Dompet',
    ibadah: 'Perlengkapan Ibadah',
    lainnya: 'Lainnya',
  }

  const newReport: UserReportItem = {
    id,
    type: payload.type,
    title: payload.title,
    description: payload.description,
    category: (payload.category as ItemCategory) || 'lainnya',
    categoryLabel: categoryLabels[payload.category] || 'Lainnya',
    imageUrl:
      payload.photoFile && URL.createObjectURL
        ? URL.createObjectURL(payload.photoFile)
        : undefined,
    hasReferencePhoto: Boolean(payload.photoFile),
    locationDetail: `${payload.location.gedung} - ${payload.location.ruangan}`,
    reportedDate: new Date().toISOString(),
    status: isPos ? 'dititipkan' : 'mencari',
    statusLabel: isPos ? 'Dititipkan di Pos' : payload.type === 'found' ? 'Dipegang Penemu' : 'Sedang Dicari',
    aiStatus: payload.type === 'lost' ? 'PENDING_VECTOR' : undefined,
    custody: payload.custody,
    posName: payload.posId,
  }

  await db.myReports.put(newReport)
  return newReport
}

const ACTIVE_SUB_STORAGE_KEY = 'sukaketemu:active_sub'

export async function clearUserLocalData(): Promise<void> {
  await Promise.all([
    db.offlineReports.clear(),
    db.claimTickets.clear(),
    db.myReports.clear(),
  ])
  if (typeof caches !== 'undefined') {
    await Promise.all([
      caches.delete('sukaketemu-api-cache').catch(() => undefined),
      caches.delete('api-cache').catch(() => undefined),
    ])
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && key.startsWith('sukaketemu:')) {
          keysToRemove.push(key)
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key)
      }
    } catch {
      // Ignore storage access errors in restricted browser contexts
    }
  }
}

export async function syncActiveUserNamespace(sub: string): Promise<void> {
  if (!sub || typeof localStorage === 'undefined') return
  try {
    const previousSub = localStorage.getItem(ACTIVE_SUB_STORAGE_KEY)
    if (previousSub !== null && previousSub !== sub) {
      await clearUserLocalData()
    }
    localStorage.setItem(ACTIVE_SUB_STORAGE_KEY, sub)
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}
