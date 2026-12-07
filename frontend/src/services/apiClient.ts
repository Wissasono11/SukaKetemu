import { API_BASE_URL } from '@/config/portal'

let unauthorizedHandler: (() => void) | null = null

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError
}

/**
 * Registers a callback to invoke when any backend response returns HTTP 401.
 * Network errors and 5xx responses never trigger this handler.
 */
export function registerUnauthorizedHandler(fn: (() => void) | null): void {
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

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(path, init)
  const contentType = response.headers.get('content-type') || ''

  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new ApiError(response.status, `Permintaan gagal (${response.status})`)
    }
    throw new TypeError('API mengembalikan respons non-JSON')
  }

  const body = (await response.json()) as Record<string, unknown>
  if (!response.ok) {
    const msg =
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error_description === 'string' && body.error_description) ||
      `Permintaan gagal (${response.status})`
    throw new ApiError(response.status, msg)
  }

  return body as T
}
