import { apiJson } from './apiClient'

export type StaffRole = 'SATPAM' | 'ADMIN'

export interface StaffAccount {
  id: string
  name: string
  email: string
  role: StaffRole
  isActive: boolean
  assignedRoomId?: string | null
  shiftLabel?: string | null
  assignedRoom?: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
}

export interface CreateStaffAccountPayload {
  name: string
  email: string
  role: StaffRole
  password: string
  assignedRoomId?: string | null
  shiftLabel?: string | null
}

export interface UpdateStaffAccountPayload {
  name?: string
  role?: StaffRole
  isActive?: boolean
  password?: string
  assignedRoomId?: string | null
  shiftLabel?: string | null
}

export async function fetchStaffAccounts(): Promise<StaffAccount[]> {
  const res = await apiJson<{ data: StaffAccount[] }>('/admin/staff')
  return res.data
}

export async function createStaffAccount(
  payload: CreateStaffAccountPayload
): Promise<StaffAccount> {
  const res = await apiJson<{ message: string; data: StaffAccount }>('/admin/staff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return res.data
}

export async function updateStaffAccount(
  id: string,
  payload: UpdateStaffAccountPayload
): Promise<StaffAccount> {
  const res = await apiJson<{ message: string; data: StaffAccount }>(
    `/admin/staff/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  )
  return res.data
}
