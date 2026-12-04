import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { MYSUKA_DASHBOARD_URL, PORTAL_PROFILE_PLACEHOLDER } from '../config/portal'
import { clearUserLocalData, syncActiveUserNamespace } from '../services/userDataService'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'
export type AuthSource = 'mysuka' | 'local'

export interface AuthSessionUser {
  sub?: string
  name: string
  initials: string
  identifier: string
  affiliation: string
  statusLabel: string
}

export interface AuthSessionContextValue {
  status: AuthStatus
  authSource: AuthSource
  user: AuthSessionUser
  portalDashboardUrl: string
  showIdleWarning: boolean
  extendSession: () => Promise<void>
  dismissIdleWarning: () => void
}

interface AuthMeApiResponse {
  authenticated?: boolean
  authSource?: AuthSource
  portalDashboardUrl?: string
  user?: Partial<AuthSessionUser>
}

const IDLE_WARNING_DELAY_MS = 13 * 60 * 1000

function computeInitials(name?: string): string {
  if (!name) return ''
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function normalizeUser(raw?: Partial<AuthSessionUser>): AuthSessionUser {
  const name = raw?.name?.trim() || PORTAL_PROFILE_PLACEHOLDER.name
  const initials =
    raw?.initials?.trim() || computeInitials(raw?.name) || PORTAL_PROFILE_PLACEHOLDER.initials

  return {
    sub: typeof raw?.sub === 'string' && raw.sub.trim() ? raw.sub.trim() : undefined,
    name,
    initials,
    identifier: raw?.identifier?.trim() || PORTAL_PROFILE_PLACEHOLDER.identifier,
    affiliation: raw?.affiliation?.trim() || PORTAL_PROFILE_PLACEHOLDER.affiliation,
    statusLabel: raw?.statusLabel?.trim() || PORTAL_PROFILE_PLACEHOLDER.statusLabel,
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
}

const AuthSessionContext = createContext<AuthSessionContextValue>(DEFAULT_CONTEXT_VALUE)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [authSource, setAuthSource] = useState<AuthSource>('local')
  const [user, setUser] = useState<AuthSessionUser>(PORTAL_PROFILE_PLACEHOLDER)
  const [portalDashboardUrl, setPortalDashboardUrl] = useState<string>(MYSUKA_DASHBOARD_URL)
  const [showIdleWarning, setShowIdleWarning] = useState(false)
  const idleTimerRef = useRef<number | null>(null)

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current)
      idleTimerRef.current = null
    }
  }, [])

  const scheduleIdleTimer = useCallback(() => {
    clearIdleTimer()
    idleTimerRef.current = window.setTimeout(() => {
      setShowIdleWarning(true)
    }, IDLE_WARNING_DELAY_MS)
  }, [clearIdleTimer])

  useEffect(() => {
    let isCancelled = false
    const controller = new AbortController()

    async function bootstrapSession() {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}api/auth/me`, {
          method: 'GET',
          credentials: 'include',
          signal: controller.signal,
        })

        if (isCancelled) return

        if (response.status === 401) {
          await clearUserLocalData()
          if (isCancelled) return
          setUser(PORTAL_PROFILE_PLACEHOLDER)
          setAuthSource('mysuka')
          setStatus('unauthenticated')
          return
        }

        if (!response.ok) {
          // Backend unavailable (404 / 5xx): keep local data intact and fall back to placeholder
          setUser(PORTAL_PROFILE_PLACEHOLDER)
          setAuthSource('local')
          setStatus('authenticated')
          return
        }

        const contentType = response.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) {
          // SPA HTML fallback when API route is not mounted
          setUser(PORTAL_PROFILE_PLACEHOLDER)
          setAuthSource('local')
          setStatus('authenticated')
          return
        }

        const data = (await response.json()) as AuthMeApiResponse
        if (isCancelled) return

        if (data.portalDashboardUrl && typeof data.portalDashboardUrl === 'string') {
          setPortalDashboardUrl(data.portalDashboardUrl)
        }

        if (data.authenticated === false) {
          await clearUserLocalData()
          if (isCancelled) return
          setUser(PORTAL_PROFILE_PLACEHOLDER)
          setAuthSource('mysuka')
          setStatus('unauthenticated')
          return
        }

        if (data.authenticated === true && data.user) {
          if (data.user.sub) {
            await syncActiveUserNamespace(data.user.sub)
            if (isCancelled) return
          }
          setUser(normalizeUser(data.user))
          setAuthSource(data.authSource === 'local' ? 'local' : 'mysuka')
          setStatus('authenticated')
          return
        }

        setUser(PORTAL_PROFILE_PLACEHOLDER)
        setAuthSource('local')
        setStatus('authenticated')
      } catch {
        if (isCancelled) return
        // Network failure or abort: do NOT clear local data; allow standalone PWA preview
        setUser(PORTAL_PROFILE_PLACEHOLDER)
        setAuthSource('local')
        setStatus('authenticated')
      }
    }

    void bootstrapSession()

    return () => {
      isCancelled = true
      controller.abort()
    }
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
      const response = await fetch(`${import.meta.env.BASE_URL}api/auth/refresh`, {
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

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      status,
      authSource,
      user,
      portalDashboardUrl,
      showIdleWarning,
      extendSession,
      dismissIdleWarning,
    }),
    [status, authSource, user, portalDashboardUrl, showIdleWarning, extendSession, dismissIdleWarning]
  )

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuthSession(): AuthSessionContextValue {
  return useContext(AuthSessionContext)
}
