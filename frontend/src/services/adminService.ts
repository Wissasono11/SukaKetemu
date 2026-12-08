import { apiJson } from './apiClient'
import { clearLocationCache } from './locationService'

export interface HotspotAnalyticsData {
  summary: {
    byType: { type: string; count: number }[]
    byStatus: { status: string; count: number }[]
    byCategory: { category: string; count: number }[]
    byCustody: { custodyStatus: string | null; count: number }[]
  }
  buildingHotspots: {
    buildingId: string
    buildingCode: string
    buildingName: string
    totalReports: number
    lostCount: number
    foundCount: number
    completedCount: number
  }[]
  roomHotspots: {
    roomId: string
    roomName: string
    floorNumber: number
    buildingName: string
    totalReports: number
  }[]
}

export interface HotspotsQueryParams {
  from?: string
  to?: string
}

export async function fetchHotspotsAnalytics(
  params?: HotspotsQueryParams
): Promise<HotspotAnalyticsData> {
  const searchParams = new URLSearchParams()
  if (params?.from) searchParams.set('from', params.from)
  if (params?.to) searchParams.set('to', params.to)
  const query = searchParams.toString()
  const path = query ? `/analytics/hotspots?${query}` : '/analytics/hotspots'
  const res = await apiJson<{ data: HotspotAnalyticsData }>(path)
  return res.data
}

export async function fetchPendingVectorCount(): Promise<number> {
  const res = await apiJson<{ data: { vectorStatus?: string }[] }>('/reports?limit=50')
  return res.data.filter((item) => item.vectorStatus === 'PENDING_VECTOR').length
}

export async function retryPendingVectors(): Promise<{ message: string }> {
  return apiJson<{ message: string }>('/reports/retry-pending-vectors', {
    method: 'POST',
  })
}

export async function createBuilding(payload: {
  code: string
  name: string
}): Promise<{ message: string }> {
  const res = await apiJson<{ message: string }>('/locations/buildings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  clearLocationCache()
  return res
}

export async function createFloor(payload: {
  buildingId: string
  number: number
}): Promise<{ message: string }> {
  const res = await apiJson<{ message: string }>('/locations/floors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  clearLocationCache()
  return res
}

export async function createRoom(payload: {
  floorId: string
  name: string
  isSecurity: boolean
  latitude?: number
  longitude?: number
}): Promise<{ message: string; data: { qrCodeToken: string } }> {
  const res = await apiJson<{ message: string; data: { qrCodeToken: string } }>(
    '/locations/rooms',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  )
  clearLocationCache()
  return res
}

export async function updateRoom(
  id: string,
  payload: {
    floorId?: string
    name?: string
    isSecurity?: boolean
    latitude?: number | null
    longitude?: number | null
  }
): Promise<{ message: string }> {
  const res = await apiJson<{ message: string }>(`/locations/rooms/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  clearLocationCache()
  return res
}

export async function deleteRoom(id: string): Promise<{ message: string }> {
  const res = await apiJson<{ message: string }>(`/locations/rooms/${id}`, {
    method: 'DELETE',
  })
  clearLocationCache()
  return res
}
