import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Bell, LogOut, User, Sun, Moon, Menu } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useAuthStore } from '@/store/auth.store'
import { useThemeStore } from '@/store/useThemeStore'
import { RolePill } from '@/components/ui/RolePill'
import { EmptyState } from '@/components/ui/EmptyState'
import type { Role } from '@/types'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'

interface NotifRow {
  _id: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
}

export function TopBar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const unreadNotifications = useAuthStore((s) => s.unreadNotifications)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifs, setNotifs] = useState<NotifRow[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const toggleTheme = useThemeStore((s) => s.toggleLightDark)
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  )

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'))
    })
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (!notifOpen || !user) {
      return
    }
    void api
      .get<NotifRow[]>('/notifications', { page: 1, limit: 15 })
      .then((res) => {
        if (res.success && res.data) {
          setNotifs(res.data)
        }
      })
      .catch(() => {
        setNotifs([])
      })
  }, [notifOpen, user])

  const handleLogout = () => {
    void logout()
    setMenuOpen(false)
  }

  const markAllRead = async (): Promise<void> => {
    await api.patch('/notifications/read-all')
    setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })))
    useAuthStore.setState({ unreadNotifications: 0 })
  }

  const markOne = async (id: string): Promise<void> => {
    await api.patch(`/notifications/${id}/read`)
    setNotifs((prev) => prev.map((n) => (mongoId(n._id) === id ? { ...n, isRead: true } : n)))
  }

  if (!user) {
    return null
  }

  return (
    <header className="topbar topbar-glass sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-transparent px-3 py-2 md:gap-4 md:px-6">
      <button
        type="button"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-content-secondary hover:bg-app-hover md:hidden"
        aria-label="Ouvrir le menu"
        onClick={onOpenSidebar}
      >
        <Menu className="h-6 w-6" />
      </button>

      <div className="flex flex-1 items-center gap-2 md:gap-4">
        {searchOpen ? (
          <div className="relative flex flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <input
              type="search"
              placeholder="Recherche..."
              className="input-glass w-full rounded-md border border-border-input py-2 pl-10 pr-3 text-sm text-content-primary placeholder:text-content-muted focus:ring-2 focus:ring-primary"
              autoFocus
              onBlur={() => setSearchOpen(false)}
            />
          </div>
        ) : (
          <>
            <button
              type="button"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-content-muted hover:bg-app-hover md:hidden"
              aria-label="Recherche"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="h-5 w-5" />
            </button>
            <div className="relative hidden max-w-md flex-1 md:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
              <input
                type="search"
                placeholder="Recherche globale..."
                className="input-glass w-full rounded-md border border-border-input py-2.5 pl-10 pr-4 text-sm text-content-primary placeholder:text-content-muted focus:ring-2 focus:ring-primary"
              />
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-app-hover"
          aria-label={isDark ? 'Mode clair' : 'Mode sombre'}
        >
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        <div className="relative">
          <button
            type="button"
            className="relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-content-secondary hover:bg-app-hover"
            aria-label="Notifications"
            onClick={() => setNotifOpen((o) => !o)}
          >
            <Bell className="h-5 w-5" />
            {unreadNotifications > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-status-danger px-0.5 text-[10px] font-bold text-white">
                {unreadNotifications > 99 ? '99+' : unreadNotifications}
              </span>
            )}
          </button>
          <AnimatePresence>
            {notifOpen && (
              <>
                <button type="button" className="fixed inset-0 z-40" aria-hidden onClick={() => setNotifOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="dropdown-glass absolute right-0 top-full z-50 mt-2 w-[min(100vw-2rem,360px)] overflow-hidden shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <span className="text-sm font-medium text-content-primary">Notifications</span>
                    <button type="button" className="text-xs text-primary hover:underline" onClick={() => void markAllRead()}>
                      Tout marquer comme lu
                    </button>
                  </div>
                  <ul className="max-h-80 overflow-y-auto">
                    {notifs.length === 0 && (
                      <li className="list-none p-2">
                        <EmptyState
                          size="sm"
                          icon={Bell}
                          title="Tout est à jour"
                          description="Vous n'avez aucune nouvelle notification."
                        />
                      </li>
                    )}
                    {notifs.map((n) => (
                      <li key={mongoId(n._id)}>
                        <button
                          type="button"
                          className={cn(
                            'w-full border-b border-border px-4 py-3 text-left text-sm hover:bg-app-hover',
                            !n.isRead && 'bg-app-surface2'
                          )}
                          onClick={() => void markOne(mongoId(n._id))}
                        >
                          <p className="font-medium text-content-primary">{n.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-content-secondary">{n.message}</p>
                          <p className="mt-1 text-xs text-content-muted">
                            {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: fr })}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="border-t border-border px-3 py-2 text-center">
                    <Link to="/settings" className="text-xs text-primary hover:underline" onClick={() => setNotifOpen(false)}>
                      Paramètres de notification
                    </Link>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        <RolePill role={user.role as Role} />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-app-surface px-2 py-1 hover:bg-app-hover md:px-3"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-semibold text-content-inverse">
              {user.name
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <span className="hidden max-w-[120px] truncate text-sm font-medium text-content-primary sm:inline">{user.name}</span>
          </button>
          <AnimatePresence>
            {menuOpen && (
              <>
                <button type="button" className="fixed inset-0 z-40" aria-hidden onClick={() => setMenuOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="dropdown-glass absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden py-1 shadow-lg"
                >
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-content-primary hover:bg-app-hover"
                    onClick={() => setMenuOpen(false)}
                  >
                    <User className="h-4 w-4" />
                    Mon profil
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-status-danger hover:bg-app-hover"
                  >
                    <LogOut className="h-4 w-4" />
                    Déconnexion
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
