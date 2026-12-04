export const MYSUKA_DASHBOARD_URL =
  import.meta.env.VITE_MYSUKA_DASHBOARD_URL || 'https://mysuka.web.id/dashboard'

/** Placeholder eksplisit sebelum sesi My-SUKA terhubung ke backend /api/auth/me. */
export const PORTAL_PROFILE_PLACEHOLDER = {
  initials: 'MS',
  name: 'Pengguna My-SUKA',
  identifier: '[DATA SESI MY-SUKA]',
  affiliation: 'Terhubung melalui Portal My-SUKA',
  statusLabel: 'Sesi Portal My-SUKA',
} as const
