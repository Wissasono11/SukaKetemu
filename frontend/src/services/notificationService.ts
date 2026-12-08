import { apiJson } from './apiClient'
import type { AppNotification } from '../components/modals/NotificationDrawer'

export type BackendNotificationType =
  | 'CLAIM_SUBMITTED'
  | 'CLAIM_VERIFIED'
  | 'CLAIM_REJECTED'
  | 'AI_MATCH_FOUND'
  | 'HANDOVER_COMPLETED'

export interface BackendNotification {
  id: string
  userId: string
  type: BackendNotificationType
  title: string
  message: string
  reportId?: string | null
  claimId?: string | null
  isRead: boolean
  createdAt: string
}

interface NotificationsResponse {
  data: BackendNotification[]
  unreadCount: number
}

function formatRelativeTime(isoDate: string): string {
  const createdMs = new Date(isoDate).getTime()
  if (Number.isNaN(createdMs)) return 'Baru saja'

  const diffSec = Math.max(0, Math.floor((Date.now() - createdMs) / 1000))
  if (diffSec < 60) return 'Baru saja'

  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} mnt lalu`

  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} jam lalu`

  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 7) return `${diffDay} hari lalu`

  return new Date(isoDate).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  })
}

function getActionMeta(type: BackendNotificationType): {
  uiType: AppNotification['type']
  actionLabel: string
  actionTarget: AppNotification['actionTarget']
} {
  if (type === 'AI_MATCH_FOUND') {
    return {
      uiType: 'aimatch',
      actionLabel: 'Tinjau di Radar AI',
      actionTarget: 'aimatch',
    }
  }

  const actionLabel =
    type === 'CLAIM_VERIFIED'
      ? 'Lihat Tiket'
      : type === 'CLAIM_SUBMITTED'
        ? 'Tinjau Klaim'
        : 'Lihat Status Klaim'

  return {
    uiType: 'claim',
    actionLabel,
    actionTarget: 'claim',
  }
}

export function mapBackendNotification(n: BackendNotification): AppNotification {
  const { uiType, actionLabel, actionTarget } = getActionMeta(n.type)
  return {
    id: n.id,
    type: uiType,
    title: n.title,
    message: n.message,
    timeAgo: formatRelativeTime(n.createdAt),
    isRead: n.isRead,
    actionLabel,
    actionTarget,
    reportId: n.reportId ?? null,
    claimId: n.claimId ?? null,
  }
}

export async function fetchMyNotifications(isBackgroundPoll = true): Promise<{
  notifications: AppNotification[]
  unreadCount: number
}> {
  const res = await apiJson<NotificationsResponse>('/notifications', {
    headers: isBackgroundPoll ? { 'x-background-poll': 'true' } : undefined,
  })
  return {
    notifications: (res.data ?? []).map(mapBackendNotification),
    unreadCount: typeof res.unreadCount === 'number' ? res.unreadCount : 0,
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiJson(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  })
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiJson('/notifications/read-all', {
    method: 'POST',
  })
}
