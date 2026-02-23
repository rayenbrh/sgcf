import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  FolderOpen,
  Kanban,
  Calendar,
  Mail,
  Sparkles,
  Users,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/store/useStore'
import { useAppStore } from '@/store/useStore'
import { SIDEBAR_NAV } from '@/app/routes'
import { cn } from '@/lib/utils'

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  FolderOpen,
  Kanban,
  Calendar,
  Mail,
  Sparkles,
  Users,
  Settings,
}

export function Sidebar() {
  const user = useAuthStore((s) => s.user)
  const tasks = useAppStore((s) => s.tasks)
  const dueItems = useAppStore((s) => s.dueItems)
  const visible = SIDEBAR_NAV.filter((item) => user && item.allowedRoles.includes(user.role))

  const now = new Date()
  const urgentTaskCount = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && t.status !== 'done').length
  const overdueDueCount = dueItems.filter((d) => d.dueDate && new Date(d.dueDate) < now && d.status !== 'invoiced').length

  function getBadge(path: string): number | null {
    if (path === '/tasks' && urgentTaskCount > 0) return urgentTaskCount
    if (path === '/due-items' && overdueDueCount > 0) return overdueDueCount
    return null
  }

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-primary-100/50 dark:border-slate-700/60 bg-glass dark:bg-dark-glass backdrop-blur-md">
      <div className="flex h-16 items-center px-6 border-b border-primary-100/50 dark:border-slate-700/60">
        <span className="bg-gradient-to-r from-primary-600 to-primary-800 dark:from-primary-400 dark:to-primary-600 bg-clip-text text-xl font-bold text-transparent">
          SGCF
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3 scrollbar-thin">
        {visible.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-all duration-200',
                  isActive ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-primary-50 dark:hover:bg-slate-700/60 hover:text-primary-700 dark:hover:text-slate-100'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-2xl bg-gradient-to-r from-primary-500 to-primary-700 dark:from-primary-600 dark:to-primary-800 shadow-soft dark:shadow-glow"
                      transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                    />
                  )}
                  <span
                    className={cn(
                      'relative z-10 flex w-full items-center gap-3 transition-transform duration-200',
                      !isActive && 'group-hover:translate-x-1'
                    )}
                  >
                    <Icon className={cn('h-5 w-5 shrink-0', isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400 group-hover:text-primary-600 dark:group-hover:text-primary-400')} />
                    <span className="relative flex-1">{item.label}</span>
                    {getBadge(item.path) !== null && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-semibold',
                          isActive ? 'bg-white/20 text-white' : 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
                        )}
                      >
                        {getBadge(item.path)}
                      </span>
                    )}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}
