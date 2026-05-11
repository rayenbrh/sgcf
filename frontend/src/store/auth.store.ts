import { create } from 'zustand'
import { API_BASE, api, apiSetAccessToken, registerTokenRefreshHandler, type ApiResponse } from '@/lib/api'
import type { User } from '@/types'
import type { Role } from '@/types'

function mapApiRole(r: string): Role {
  if (r === 'employee') {
    return 'employe'
  }
  if (r === 'admin' || r === 'manager' || r === 'employe' || r === 'client') {
    return r
  }
  return 'employe'
}

function toUser(data: Record<string, unknown>): User {
  const rawId = data._id
  const id =
    typeof rawId === 'string'
      ? rawId
      : rawId && typeof rawId === 'object' && 'toString' in rawId
        ? String((rawId as { toString: () => string }).toString())
        : ''
  const cid = data.clientId
  let clientId: string | undefined
  if (typeof cid === 'string') {
    clientId = cid
  } else if (cid && typeof cid === 'object' && 'toString' in cid) {
    clientId = String((cid as { toString: () => string }).toString())
  }
  const created = data.createdAt
  const createdAt =
    typeof created === 'string'
      ? created
      : created instanceof Date
        ? created.toISOString()
        : typeof created === 'object' && created !== null && 'toISOString' in created
          ? (created as Date).toISOString()
          : new Date().toISOString()
  return {
    id,
    name: String(data.name ?? ''),
    email: String(data.email ?? ''),
    role: mapApiRole(String(data.role ?? 'employe')),
    isActive: Boolean(data.isActive ?? true),
    clientId,
    createdAt,
  }
}

export interface AuthState {
  user: User | null
  accessToken: string | null
  unreadNotifications: number
  isLoading: boolean
  isAuthenticated: boolean

  setAccessToken: (token: string | null) => void
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  loadMe: (opts?: { bootstrap?: boolean }) => Promise<void>
  initializeAuth: () => Promise<void>
  isAllowed: (role: Role) => boolean
}

registerTokenRefreshHandler((token: string) => {
  useAuthStore.setState({ accessToken: token })
})

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  unreadNotifications: 0,
  isLoading: true,
  isAuthenticated: false,

  setAccessToken: (token) => {
    apiSetAccessToken(token)
    set({ accessToken: token })
  },

  login: async (email, password) => {
    const res = await api.post<{ user: Record<string, unknown>; accessToken: string }>('/auth/login', {
      email,
      password,
    })
    if (!res.success || !res.data) {
      throw new Error(res.message || 'Connexion impossible')
    }
    const { user: raw, accessToken } = res.data
    apiSetAccessToken(accessToken)
    const user = toUser(raw)
    set({
      accessToken,
      user,
      isAuthenticated: true,
      unreadNotifications: 0,
    })
    await get().loadMe()
  },

  logout: async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* ignore */
    }
    apiSetAccessToken(null)
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      unreadNotifications: 0,
    })
    window.location.href = '/login'
  },

  loadMe: async (opts) => {
    const res = await api.get<{ user: Record<string, unknown>; unreadNotifications: number }>(
      '/auth/me',
      undefined,
      { noRedirectOn401: opts?.bootstrap === true }
    )
    if (!res.success || !res.data) {
      throw new Error(res.message || 'Profil indisponible')
    }
    const user = toUser(res.data.user)
    set({
      user,
      unreadNotifications: res.data.unreadNotifications ?? 0,
      isAuthenticated: true,
    })
  },

  initializeAuth: async () => {
    set({ isLoading: true })
    apiSetAccessToken(null)
    try {
      const r = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      if (r.ok) {
        const j = (await r.json()) as ApiResponse<{ accessToken: string }>
        if (j.success && j.data?.accessToken) {
          apiSetAccessToken(j.data.accessToken)
          set({ accessToken: j.data.accessToken })
        }
      }
    } catch {
      /* ignore */
    }
    try {
      await get().loadMe({ bootstrap: true })
    } catch {
      set({
        user: null,
        isAuthenticated: false,
        unreadNotifications: 0,
      })
    } finally {
      set({ isLoading: false })
    }
  },

  isAllowed: (role: Role) => {
    const { user } = get()
    if (!user) {
      return false
    }
    const order: Role[] = ['client', 'employe', 'manager', 'admin']
    return order.indexOf(user.role) >= order.indexOf(role)
  },
}))
