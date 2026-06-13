import { NavLink } from 'react-router-dom'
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
  Bell,
  ScrollText,
  X,
  PanelLeftClose,
  PanelLeft,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { SIDEBAR_NAV } from '@/app/routes'
import { cn } from '@/lib/utils'
import { useBreakpoint } from '@/hooks/useBreakpoint'
import { useNavBadges } from '@/hooks/useNavBadges'
import type { SidebarState } from '@/hooks/useSidebar'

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
  Bell,
  ScrollText,
}

export function Sidebar({ state }: { state: SidebarState }) {
  const user = useAuthStore((s) => s.user)
  const { isMobile, isDesktop } = useBreakpoint()
  const { overdueDue, urgentTasks } = useNavBadges()
  const visible = SIDEBAR_NAV.filter((item) => user && item.allowedRoles.includes(user.role))

  const collapsed = state.isCollapsed && !isMobile

  function getBadge(path: string): number | null {
    if (path === '/tasks' && urgentTasks > 0) {
      return urgentTasks
    }
    if (path === '/due-items' && overdueDue > 0) {
      return overdueDue
    }
    return null
  }

  const widthClass = collapsed ? 'md:w-16' : 'md:w-64'

  const inner = (
    <>
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        {!collapsed && (
          <span className="bg-gradient-to-r from-white to-white/80 bg-clip-text text-lg font-bold text-transparent">
            SGCF
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {isDesktop && (
            <button
              type="button"
              onClick={state.toggleCollapse}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sidebar-text hover:bg-sidebar-hover"
              aria-label={collapsed ? 'Développer le menu' : 'Réduire le menu'}
            >
              {collapsed ? <PanelLeft className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={state.close}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sidebar-text hover:bg-sidebar-hover"
              aria-label="Fermer le menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2 scrollbar-thin">
        {visible.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard
          const badge = getBadge(item.path)
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => isMobile && state.close()}
              className={({ isActive }) =>
                cn(
                  'group relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-active text-sidebar-active_text'
                    : 'text-sidebar-text hover:bg-sidebar-hover hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {badge !== null && (
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-xs font-semibold',
                            isActive ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-200'
                          )}
                        >
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
    </>
  )

  if (isMobile) {
    return (
      <>
        {state.isOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            aria-label="Fermer le menu"
            onClick={state.close}
          />
        )}
        <aside
          className={cn(
            'sidebar-glass fixed inset-y-0 left-0 z-50 flex w-[min(280px,85vw)] flex-col border-r border-white/10 text-sidebar-text shadow-lg transition-transform duration-200',
            state.isOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {inner}
        </aside>
      </>
    )
  }

  return (
    <aside
      className={cn(
        'sidebar-glass sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/10 text-sidebar-text md:flex',
        widthClass
      )}
    >
      {inner}
    </aside>
  )
}
