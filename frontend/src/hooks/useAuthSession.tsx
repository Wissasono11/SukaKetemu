import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { API_BASE_URL, MYSUKA_DASHBOARD_URL, PORTAL_PROFILE_PLACEHOLDER } from '../config/portal'
import { registerUnauthorizedHandler } from '../services/apiClient'
import { clearUserLocalData, syncActiveUserNamespace } from '../services/userDataService'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'
export type AuthSource = 'mysuka' | 'local'
export type UserRole = 'USER' | 'SATPAM' | 'ADMIN'

export interface AuthSessionUser {
  id?: string
  sub?: string
  name: string
  initials: string
  identifier: string
  affiliation: string
  statusLabel: string
  photoUrl?: string | null
  role?: UserRole
  assignedRoomId?: string | null
  shiftLabel?: string | null
}

export interface AuthSessionContextValue {
  status: AuthStatus
  authSource: AuthSource
  user: AuthSessionUser
  portalDashboardUrl: string
  showIdleWarning: boolean
  extendSession: () => Promise<void>
  dismissIdleWarning: () => void
  refreshSession: () => Promise<void>
  logoutLocal: () => Promise<void>
}

interface AuthMeApiResponse {
  authenticated?: boolean
  authSource?: AuthSource
  portalDashboardUrl?: string
  user?: Partial<AuthSessionUser> & {
    nimNip?: string | null
    photoUrl?: string | null
    role?: UserRole
    assignedRoomId?: string | null
    shiftLabel?: string | null
  }
  sessionPolicy?: {
    idleTimeoutSec?: number
    warningBeforeSec?: number
    remainingIdleSec?: number | null
  }
}

const DEFAULT_IDLE_WARNING_DELAY_MS = 28 * 60 * 1000

function computeInitials(name?: string): string {
  if (!name) return ''
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function normalizeUser(
  raw?: AuthMeApiResponse['user'],
  source: AuthSource = 'mysuka'
): AuthSessionUser {
  const name = raw?.name?.trim() || PORTAL_PROFILE_PLACEHOLDER.name
  const initials =
    raw?.initials?.trim() || computeInitials(raw?.name) || PORTAL_PROFILE_PLACEHOLDER.initials
  const identifier =
    raw?.identifier?.trim() || raw?.nimNip?.trim() || PORTAL_PROFILE_PLACEHOLDER.identifier
  const statusLabel =
    raw?.statusLabel?.trim() ||
    (source === 'local' && raw?.role
      ? raw.role === 'ADMIN'
        ? 'Admin Lokal'
        : raw.role === 'SATPAM'
          ? 'Satpam Lokal'
          : `Akun Lokal (${raw.role})`
      : PORTAL_PROFILE_PLACEHOLDER.statusLabel)

  return {
    id: typeof raw?.id === 'string' ? raw.id : undefined,
    sub: typeof raw?.sub === 'string' && raw.sub.trim() ? raw.sub.trim() : undefined,
    name,
    initials,
    identifier,
    affiliation: raw?.affiliation?.trim() || 'UIN Sunan Kalijaga Yogyakarta',
    statusLabel,
    photoUrl: raw?.photoUrl ?? null,
    role: raw?.role,
    assignedRoomId: raw?.assignedRoomId ?? null,
    shiftLabel: raw?.shiftLabel ?? null,
  }
}

const DEFAULT_CONTEXT_VALUE: AuthSessionContextValue = {
  status: 'authenticated',
  authSource: 'local',
  user: PORTAL_PROFILE_PLACEHOLDER,
  portalDashboardUrl: MYSUKA_DASHBOARD_URL,
  showIdleWarning: false,
  extendSession: async () => undefined,
  dismissIdleWarning: () => undefined,
  refreshSession: async () => undefined,
  logoutLocal: async () => undefined,
}

async function fetchBootstrapSession(signal?: AbortSignal): Promise<{
  status: AuthStatus
  authSource: AuthSource
  user: AuthSessionUser
  portalDashboardUrl?: string
  warnDelayMs?: number
  clearLocal?: boolean
  subKey?: string
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      credentials: 'include',
      signal,
    })

    if (response.status === 401) {
      return {
        status: 'unauthenticated',
        authSource: 'mysuka',
        user: PORTAL_PROFILE_PLACEHOLDER,
        clearLocal: true,
      }
    }

    const allowOfflineDemo = import.meta.env.VITE_OFFLINE_DEMO === 'true'
    const contentType = response.headers.get('content-type') || ''
    if (!response.ok || !contentType.includes('application/json')) {
      return allowOfflineDemo
        ? {
            status: 'authenticated',
            authSource: 'local',
            user: PORTAL_PROFILE_PLACEHOLDER,
          }
        : {
            status: 'unauthenticated',
            authSource: 'mysuka',
            user: PORTAL_PROFILE_PLACEHOLDER,
            clearLocal: true,
          }
    }

    const data = (await response.json()) as AuthMeApiResponse
    const portalUrl =
      data.portalDashboardUrl && typeof data.portalDashboardUrl === 'string'
        ? data.portalDashboardUrl
        : undefined

    if (data.authenticated === false) {
      return {
        status: 'unauthenticated',
        authSource: 'mysuka',
        user: PORTAL_PROFILE_PLACEHOLDER,
        portalDashboardUrl: portalUrl,
        clearLocal: true,
      }
    }

    const source: AuthSource = data.authSource === 'local' ? 'local' : 'mysuka'
    if ((data.authenticated === true || Boolean(data.user?.id)) && data.user) {
      const warnDelayMs =
        data.sessionPolicy?.idleTimeoutSec && data.sessionPolicy?.warningBeforeSec
          ? Math.max(
              30,
              data.sessionPolicy.idleTimeoutSec - data.sessionPolicy.warningBeforeSec
            ) * 1000
          : undefined

      return {
        status: 'authenticated',
        authSource: source,
        user: normalizeUser(data.user, source),
        portalDashboardUrl: portalUrl,
        warnDelayMs,
        subKey: data.user.sub || data.user.id,
      }
    }

    return allowOfflineDemo
      ? {
          status: 'authenticated',
          authSource: 'local',
          user: PORTAL_PROFILE_PLACEHOLDER,
          portalDashboardUrl: portalUrl,
        }
      : {
          status: 'unauthenticated',
          authSource: 'mysuka',
          user: PORTAL_PROFILE_PLACEHOLDER,
          portalDashboardUrl: portalUrl,
          clearLocal: true,
        }
  } catch {
    return import.meta.env.VITE_OFFLINE_DEMO === 'true'
      ? {
          status: 'authenticated',
          authSource: 'local',
          user: PORTAL_PROFILE_PLACEHOLDER,
        }
      : {
          status: 'unauthenticated',
          authSource: 'mysuka',
          user: PORTAL_PROFILE_PLACEHOLDER,
          clearLocal: true,
        }
  }
}

const AuthSessionContext = createContext<AuthSessionContextValue>(DEFAULT_CONTEXT_VALUE)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [authSource, setAuthSource] = useState<AuthSource>('local')
  const [user, setUser] = useState<AuthSessionUser>(PORTAL_PROFILE_PLACEHOLDER)
  const [portalDashboardUrl, setPortalDashboardUrl] = useState<string>(MYSUKA_DASHBOARD_URL)
  const [idleWarningDelayMs, setIdleWarningDelayMs] = useState<number>(DEFAULT_IDLE_WARNING_DELAY_MS)
  const [showIdleWarning, setShowIdleWarning] = useState(false)
  const idleTimerRef = useRef<number | null>(null)

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = null
    }
  }, [])

  const scheduleIdleTimer = useCallback(
    (delayMs = idleWarningDelayMs) => {
      clearIdleTimer()
      idleTimerRef.current = window.setTimeout(() => {
        setShowIdleWarning(true)
      }, delayMs)
    },
    [clearIdleTimer, idleWarningDelayMs]
  )

  const applySessionResult = useCallback(
    async (
      result: {
        status: AuthStatus
        authSource: AuthSource
        user: AuthSessionUser
        portalDashboardUrl?: string
        warnDelayMs?: number
        clearLocal?: boolean
        subKey?: string
      },
      signal?: AbortSignal
    ) => {
      if (signal?.aborted) return
      if (result.clearLocal) {
        await clearUserLocalData()
        if (signal?.aborted) return
      }
      if (result.subKey) {
        await syncActiveUserNamespace(result.subKey)
        if (signal?.aborted) return
      }
      if (result.portalDashboardUrl) {
        setPortalDashboardUrl(result.portalDashboardUrl)
      }
      if (result.warnDelayMs) {
        setIdleWarningDelayMs(result.warnDelayMs)
      }
      setUser(result.user)
      setAuthSource(result.authSource)
      setStatus(result.status)
    },
    []
  )

  useEffect(() => {
    const root = document.documentElement
    const linkId = 'mysuka-cat-tokens'
    const existing = document.getElementById(linkId)

    if (status === 'authenticated' && authSource === 'mysuka') {
      root.setAttribute('data-theme', 'mysuka')
      if (!existing) {
        const link = document.createElement('link')
        link.id = linkId
        link.rel = 'stylesheet'
        link.href = '/assets/design/v1/tokens.css'
        document.head.appendChild(link)
      }
    } else {
      root.removeAttribute('data-theme')
      existing?.remove()
    }
  }, [status, authSource])

  const refreshSession = useCallback(async () => {
    const result = await fetchBootstrapSession()
    await applySessionResult(result)
  }, [applySessionResult])

  useEffect(() => {
    const controller = new AbortController()
    void fetchBootstrapSession(controller.signal).then((result) =>
      applySessionResult(result, controller.signal)
    )
    return () => {
      controller.abort()
    }
  }, [applySessionResult])

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      void clearUserLocalData().finally(() => {
        setShowIdleWarning(false)
        setUser(PORTAL_PROFILE_PLACEHOLDER)
        setAuthSource('mysuka')
        setStatus('unauthenticated')
      })
    })
    return () => registerUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    if (status !== 'authenticated' || authSource !== 'mysuka' || showIdleWarning) {
      clearIdleTimer()
      return
    }

    scheduleIdleTimer()

    const handleActivity = () => {
      scheduleIdleTimer()
    }

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    for (const eventName of events) {
      window.addEventListener(eventName, handleActivity, { passive: true })
    }

    return () => {
      clearIdleTimer()
      for (const eventName of events) {
        window.removeEventListener(eventName, handleActivity)
      }
    }
  }, [status, authSource, showIdleWarning, scheduleIdleTimer, clearIdleTimer])

  const extendSession = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })

      if (response.status === 401) {
        await clearUserLocalData()
        setShowIdleWarning(false)
        setStatus('unauthenticated')
        return
      }
    } catch {
      // Keep session UI responsive if backend refresh endpoint is unreachable
    }

    setShowIdleWarning(false)
    scheduleIdleTimer()
  }, [scheduleIdleTimer])

  const dismissIdleWarning = useCallback(() => {
    setShowIdleWarning(false)
    scheduleIdleTimer()
  }, [scheduleIdleTimer])

  const logoutLocal = useCallback(async () => {
    try {
      await fetch(`${API_BASE_URL}/auth/local-logout`, {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Clear local session state even if network request fails
    } finally {
      await clearUserLocalData()
      setShowIdleWarning(false)
      setUser(PORTAL_PROFILE_PLACEHOLDER)
      setAuthSource('mysuka')
      setStatus('unauthenticated')
    }
  }, [])

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      status,
      authSource,
      user,
      portalDashboardUrl,
      showIdleWarning,
      extendSession,
      dismissIdleWarning,
      refreshSession,
      logoutLocal,
    }),
    [
      status,
      authSource,
      user,
      portalDashboardUrl,
      showIdleWarning,
      extendSession,
      dismissIdleWarning,
      refreshSession,
      logoutLocal,
    ]
  )

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuthSession(): AuthSessionContextValue {
  return useContext(AuthSessionContext)
}
