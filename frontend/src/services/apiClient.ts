import { API_BASE_URL } from '@/config/portal'

let unauthorizedHandler: (() => void) | null = null

/**
 * Registers a callback to invoke when any backend response returns HTTP 401.
 * Network errors and 5xx responses never trigger this handler.
 */
export function registerUnauthorizedHandler(fn: () => void): void {
  unauthorizedHandler = fn
}

/**
 * Resolves `path` against `API_BASE_URL`, sends the request with
 * `credentials: 'include'`, and notifies the registered handler on HTTP 401.
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

  const response = await fetch(url, {
    ...init,
    credentials: 'include',
  })

  if (response.status === 401) {
    unauthorizedHandler?.()
  }

  return response
}
