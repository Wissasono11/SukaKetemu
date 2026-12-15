export const MYSUKA_DASHBOARD_URL =
  import.meta.env.VITE_MYSUKA_DASHBOARD_URL || 'https://mysuka.web.id/dashboard'

export const MYSUKA_LOGIN_URL =
  import.meta.env.VITE_MYSUKA_LOGIN_URL || 'https://mysuka.web.id/login'

export const MYSUKA_SSO_START_URL =
  import.meta.env.VITE_MYSUKA_SSO_START_URL ||
  new URL('/sukaketemu/sso-start', MYSUKA_DASHBOARD_URL).toString()

const STAFF_LANDING_HOSTS = (
  import.meta.env.VITE_STAFF_LANDING_HOSTS || 'sukaketemu.vercel.app,localhost,127.0.0.1'
)
  .split(',')
  .map((h: string) => h.trim().toLowerCase())
  .filter(Boolean)

export function isStaffLandingHost(): boolean {
  if (typeof window === 'undefined') return false
  return STAFF_LANDING_HOSTS.includes(window.location.hostname.toLowerCase())
}

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || `${import.meta.env.BASE_URL}api`
).replace(/\/$/, '')

/** Placeholder eksplisit sebelum sesi My-SUKA terhubung ke backend /api/auth/me. */
export const PORTAL_PROFILE_PLACEHOLDER = {
  initials: 'MS',
  name: 'Pengguna My-SUKA',
  identifier: '[DATA SESI MY-SUKA]',
  affiliation: 'Terhubung melalui Portal My-SUKA',
  statusLabel: 'Sesi Portal My-SUKA',
} as const
