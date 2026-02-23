import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Bell, LogOut, User, Sun, Moon } from 'lucide-react'
import { useAuthStore } from '@/store/useStore'
import { useThemeStore } from '@/store/useThemeStore'
import { RolePill } from '@/components/ui/RolePill'
import type { Role } from '@/types'
import { cn } from '@/lib/utils'

export function TopBar() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggle)

  const handleLogout = () => {
    logout()
    navigate('/login')
    setMenuOpen(false)
  }

  if (!user) return null

  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b border-primary-100/50 dark:border-slate-700/60 bg-white/50 dark:bg-slate-900/50 px-6 backdrop-blur-sm">
      <div className="flex flex-1 items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="search"
            placeholder="Recherche globale..."
            className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-600/80 bg-white/80 dark:bg-slate-800/80 py-2.5 pl-11 pr-4 text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-inner transition-all duration-150 focus:border-primary-300 dark:focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className={cn(
            'rounded-full p-2.5 transition-all duration-200 hover:bg-primary-100/80 dark:hover:bg-slate-700',
            'text-slate-500 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400'
          )}
          aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <button
          type="button"
          className="rounded-2xl p-2.5 text-slate-500 dark:text-slate-400 transition-colors duration-150 hover:bg-primary-50 dark:hover:bg-slate-700 hover:text-primary-600 dark:hover:text-primary-400"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
        </button>
        <RolePill role={user.role as Role} />
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-600/80 bg-white/80 dark:bg-slate-800/80 px-3 py-2.5 shadow-soft transition-all duration-150 hover:border-primary-200 dark:hover:border-slate-500 hover:shadow-card"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-sm">
              <User className="h-4 w-4" />
            </div>
            <span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-700 dark:text-slate-200 sm:inline">
              {user.name}
            </span>
          </button>
          <AnimatePresence>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden
                />
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-600/80 bg-white/95 dark:bg-slate-800/95 py-1.5 shadow-card backdrop-blur-md"
                >
                  <Link
                    to="/settings"
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition-colors hover:bg-primary-50/80 dark:hover:bg-slate-700/80 hover:text-primary-700 dark:hover:text-primary-300"
                    onClick={() => setMenuOpen(false)}
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    Mon profil
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 transition-colors hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:text-rose-700 dark:hover:text-rose-400"
                  >
                    <LogOut className="h-4 w-4 text-slate-400" />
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
