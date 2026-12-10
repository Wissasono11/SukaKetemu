import { apiJson } from './apiClient'
import { CAMPUS_LOCATIONS, parseLocationQr, type CampusLocation } from '../data/locations'
import { POS_SATPAM_LIST } from '../data/mockItems'
import type { PosSatpamInfo } from '../types/lostFound'

export interface LocationOption extends CampusLocation {
  roomId?: string
  buildingId?: string
  isSecurity?: boolean
}

export interface HierarchyBuilding {
  id: string
  code: string
  name: string
  floors: {
    id: string
    number: number
    rooms: {
      id: string
      name: string
      isSecurity: boolean
      qrCodeToken?: string
      latitude?: number | null
      longitude?: number | null
    }[]
  }[]
}

interface SecurityPostApiRow {
  id: string
  name: string
  qrCodeToken?: string
  latitude?: number | null
  longitude?: number | null
  floor: {
    id: string
    number: number
    building: { id: string; code: string; name: string }
  }
  assignedOfficers?: {
    id: string
    name: string
    shiftLabel?: string | null
  }[]
}

interface QrLookupResponse {
  roomId: string
  roomName: string
  isSecurityPost: boolean
  floorId: string
  floorNumber: number
  buildingId: string
  buildingName: string
}

let cachedLocations: LocationOption[] | null = null
let cachedPosts: PosSatpamInfo[] | null = null

export function clearLocationCache(): void {
  cachedLocations = null
  cachedPosts = null
}

export async function fetchLocationsHierarchyTree(): Promise<HierarchyBuilding[]> {
  const res = await apiJson<{ data: HierarchyBuilding[] }>('/locations/hierarchy')
  return res.data
}

export async function fetchLocationsHierarchy(): Promise<LocationOption[]> {
  if (cachedLocations) return cachedLocations
  try {
    const res = await apiJson<{ data: HierarchyBuilding[] }>('/locations/hierarchy')
    const flattened: LocationOption[] = []
    for (const b of res.data) {
      for (const f of b.floors) {
        const lantai = `Lantai ${f.number}`
        for (const r of f.rooms) {
          flattened.push({
            id: r.qrCodeToken ?? r.id,
            roomId: r.id,
            buildingId: b.id,
            gedung: b.name,
            lantai,
            ruangan: r.name,
            isSecurity: r.isSecurity,
          })
        }
      }
    }
    if (flattened.length > 0) {
      cachedLocations = flattened
      return flattened
    }
  } catch {
    // Fallback to static master data when offline / backend unmounted
  }
  return CAMPUS_LOCATIONS
}

export async function fetchSecurityPosts(): Promise<PosSatpamInfo[]> {
  if (cachedPosts) return cachedPosts
  try {
    const res = await apiJson<{ data: SecurityPostApiRow[] }>('/locations/security-posts')
    const mapped: PosSatpamInfo[] = res.data.map((post) => {
      const staticMatch = POS_SATPAM_LIST.find(
        (p) =>
          (post.qrCodeToken && p.code.toLowerCase() === post.qrCodeToken.toLowerCase()) ||
          post.name.toLowerCase().includes(p.name.toLowerCase()) ||
          p.name.toLowerCase().includes(post.name.toLowerCase())
      )
      const officers = post.assignedOfficers ?? []
      const officerNames = officers.map((o) => o.name).join(', ')
      const officerShifts = Array.from(
        new Set(officers.map((o) => o.shiftLabel?.trim()).filter(Boolean))
      ).join(' / ')
      return {
        id: post.id,
        name: post.name,
        code: post.qrCodeToken ?? post.id,
        location: `Lantai ${post.floor.number}, ${post.floor.building.name}`,
        officer: officerNames || 'Petugas Pos Satpam',
        shift: officerShifts || 'Shift Operasional',
        storedItemsCount: staticMatch?.storedItemsCount ?? 0,
        operatingHours: staticMatch?.operatingHours ?? '07.00 - 21.00 WIB',
        lat: post.latitude ?? undefined,
        lng: post.longitude ?? undefined,
      }
    })
    if (mapped.length > 0) {
      cachedPosts = mapped
      return mapped
    }
  } catch {
    // Fallback to static pos list when offline / backend unmounted
  }
  return POS_SATPAM_LIST
}

export function normalizeQrToken(rawText: string): string {
  const raw = rawText.trim()
  return raw.startsWith('SUKAKETEMU:') ? raw.slice('SUKAKETEMU:'.length).trim() : raw
}

export async function resolveLocationByQr(rawText: string): Promise<LocationOption | undefined> {
  const token = normalizeQrToken(rawText)
  if (!token) return undefined

  try {
    const res = await apiJson<QrLookupResponse>(
      `/locations/qr/${encodeURIComponent(token)}`
    )
    return {
      id: token,
      roomId: res.roomId,
      buildingId: res.buildingId,
      gedung: res.buildingName,
      lantai: `Lantai ${res.floorNumber}`,
      ruangan: res.roomName,
      isSecurity: res.isSecurityPost,
    }
  } catch {
    return parseLocationQr(rawText.startsWith('SUKAKETEMU:') ? rawText : `SUKAKETEMU:${token}`)
  }
}
