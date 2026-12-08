export const MYSUKA_DASHBOARD_URL =
  import.meta.env.VITE_MYSUKA_DASHBOARD_URL || 'https://mysuka.web.id/dashboard'

export const MYSUKA_LOGIN_URL =
  import.meta.env.VITE_MYSUKA_LOGIN_URL || 'https://mysuka.web.id/login'

export const MYSUKA_SSO_START_URL =
  import.meta.env.VITE_MYSUKA_SSO_START_URL ||
  new URL('/sukaketemu/sso-start', MYSUKA_DASHBOARD_URL).toString()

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
