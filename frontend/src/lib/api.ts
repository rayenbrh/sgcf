export const API_BASE = import.meta.env.VITE_API_URL || '/api'

export interface ApiResponse<T> {
  success: boolean
  data?: T
  message?: string
  errors?: string[]
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: string[]
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

let accessTokenMem: string | null = null
let onTokenRefreshed: ((token: string) => void) | null = null

export function apiSetAccessToken(token: string | null): void {
  accessTokenMem = token
}

export function apiGetAccessToken(): string | null {
  return accessTokenMem
}

export function registerTokenRefreshHandler(handler: (token: string) => void): void {
  onTokenRefreshed = handler
}

let refreshInFlight: Promise<boolean> | null = null

async function attemptTokenRefresh(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!res.ok) {
        return false
      }
      const json = (await res.json()) as ApiResponse<{ accessToken: string }>
      if (json.success && json.data?.accessToken) {
        accessTokenMem = json.data.accessToken
        onTokenRefreshed?.(json.data.accessToken)
        return true
      }
      return false
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

type RequestOptions = RequestInit & {
  params?: Record<string, string | number | boolean | undefined>
  skipAuth?: boolean
  /** Ne pas rediriger vers /login (bootstrap, page publique) */
  noRedirectOn401?: boolean
}

async function parseJsonResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const text = await response.text()
  if (!text) {
    return { success: response.ok }
  }
  try {
    return JSON.parse(text) as ApiResponse<T>
  } catch {
    throw new ApiError(response.status, 'Réponse invalide du serveur')
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { params, skipAuth, noRedirectOn401, ...fetchOptions } = options
  const url = new URL(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, window.location.origin)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) {
        url.searchParams.set(k, String(v))
      }
    })
  }

  const headers = new Headers(fetchOptions.headers)
  const isForm = fetchOptions.body instanceof FormData
  if (!isForm && fetchOptions.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (!skipAuth) {
    const token = accessTokenMem
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const exec = async (): Promise<Response> => {
    return fetch(url.toString(), {
      ...fetchOptions,
      headers,
      credentials: 'include',
    })
  }

  let response = await exec()

  const apiPath = url.pathname

  if (response.status === 401 && !skipAuth) {
    const allowRefresh = !apiPath.includes('/auth/refresh') && !apiPath.includes('/auth/login')
    if (allowRefresh) {
      const refreshed = await attemptTokenRefresh()
      if (refreshed) {
        const retryHeaders = new Headers(fetchOptions.headers)
        if (!isForm && fetchOptions.body !== undefined && !retryHeaders.has('Content-Type')) {
          retryHeaders.set('Content-Type', 'application/json')
        }
        const newTok = accessTokenMem
        if (newTok) {
          retryHeaders.set('Authorization', `Bearer ${newTok}`)
        }
        response = await fetch(url.toString(), {
          ...fetchOptions,
          headers: retryHeaders,
          credentials: 'include',
        })
      }
    }
  }

  if (response.status === 401) {
    const isLoginFail = apiPath.includes('/auth/login')
    const errText = await response.text()
    let message = 'Session expirée'
    let errors: string[] | undefined
    try {
      const j = JSON.parse(errText) as ApiResponse<unknown>
      if (typeof j.message === 'string') {
        message = j.message
      }
      if (j.errors) {
        errors = j.errors
      }
    } catch {
      /* ignore */
    }
    if (!isLoginFail && !noRedirectOn401) {
      apiSetAccessToken(null)
      window.location.href = '/login'
    }
    throw new ApiError(401, message, errors)
  }

  if (response.status === 204) {
    return { success: true } as ApiResponse<T>
  }

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new ApiError(response.status, response.statusText || 'Erreur réseau')
    }
    return { success: true } as ApiResponse<T>
  }

  const parsed = await parseJsonResponse<T>(response)

  if (!response.ok) {
    const msg = parsed.message || 'Une erreur est survenue'
    throw new ApiError(response.status, msg, parsed.errors)
  }

  return parsed
}

export async function requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  const { params, ...fetchOptions } = options
  const url = new URL(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, window.location.origin)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) {
        url.searchParams.set(k, String(v))
      }
    })
  }
  const headers = new Headers(fetchOptions.headers)
  const token = accessTokenMem
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response = await fetch(url.toString(), {
    ...fetchOptions,
    headers,
    credentials: 'include',
  })

  if (response.status === 401) {
    const refreshed = await attemptTokenRefresh()
    if (refreshed) {
      const retryHeaders = new Headers(fetchOptions.headers)
      const newTok = accessTokenMem
      if (newTok) {
        retryHeaders.set('Authorization', `Bearer ${newTok}`)
      }
      response = await fetch(url.toString(), {
        ...fetchOptions,
        headers: retryHeaders,
        credentials: 'include',
      })
    }
  }

  if (response.status === 401) {
    apiSetAccessToken(null)
    window.location.href = '/login'
    throw new ApiError(401, 'Session expirée')
  }

  if (!response.ok) {
    const errText = await response.text()
    let message = response.statusText
    try {
      const j = JSON.parse(errText) as { message?: string }
      if (j.message) {
        message = j.message
      }
    } catch {
      /* ignore */
    }
    throw new ApiError(response.status, message)
  }

  return response.blob()
}

export const api = {
  get: <T>(path: string, params?: RequestOptions['params'], opts?: Pick<RequestOptions, 'noRedirectOn401'>) =>
    request<T>(path, { method: 'GET', params, noRedirectOn401: opts?.noRedirectOn401 }),

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  upload: <T>(path: string, formData: FormData) =>
    request<T>(path, {
      method: 'POST',
      body: formData,
    }),

  blob: (path: string, params?: RequestOptions['params']) => requestBlob(path, { method: 'GET', params }),
}
