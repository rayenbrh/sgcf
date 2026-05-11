import type { Role } from '@/types'

export interface RouteConfig {
  path: string
  label: string
  icon: string
  allowedRoles: Role[]
  children?: { path: string; label: string; allowedRoles: Role[] }[]
}

export const SIDEBAR_NAV: RouteConfig[] = [
  { path: '/dashboard', label: 'Tableau de bord', icon: 'LayoutDashboard', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/clients', label: 'Clients & Sociétés', icon: 'Building2', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/admin/types', label: 'Types & Calendriers', icon: 'CalendarDays', allowedRoles: ['admin'] },
  { path: '/due-items', label: 'Échéances', icon: 'Clock', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/invoices', label: 'Facturation', icon: 'FileText', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/documents', label: 'Documents', icon: 'FolderOpen', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/tasks', label: 'Tâches / Kanban', icon: 'Kanban', allowedRoles: ['admin', 'manager', 'employe'] },
  { path: '/calendar', label: 'Calendrier', icon: 'Calendar', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/email', label: 'Email', icon: 'Mail', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/ai-studio', label: 'AI Studio', icon: 'Sparkles', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/admin/users', label: 'Utilisateurs', icon: 'Users', allowedRoles: ['admin'] },
  { path: '/admin/audit', label: "Journal d'audit", icon: 'ScrollText', allowedRoles: ['admin'] },
  { path: '/notifications', label: 'Notifications', icon: 'Bell', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { path: '/settings', label: 'Paramètres', icon: 'Settings', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
]

export const ROUTE_ACCESS: Record<string, Role[]> = {
  '/dashboard': ['admin', 'manager', 'employe', 'client'],
  '/clients': ['admin', 'manager', 'employe', 'client'],
  '/clients/:clientId': ['admin', 'manager', 'employe', 'client'],
  '/companies/:companyId': ['admin', 'manager', 'employe', 'client'],
  '/companies/:companyId/pricing': ['admin', 'manager'],
  '/admin/types': ['admin'],
  '/admin/types/new': ['admin'],
  '/admin/types/:typeId': ['admin'],
  '/admin/users': ['admin'],
  '/admin/audit': ['admin'],
  '/notifications': ['admin', 'manager', 'employe', 'client'],
  '/due-items': ['admin', 'manager', 'employe', 'client'],
  '/invoices': ['admin', 'manager', 'employe', 'client'],
  '/invoices/:invoiceId': ['admin', 'manager', 'employe', 'client'],
  '/payments': ['admin', 'manager', 'employe'],
  '/documents': ['admin', 'manager', 'employe', 'client'],
  '/tasks': ['admin', 'manager', 'employe'],
  '/calendar': ['admin', 'manager', 'employe', 'client'],
  '/email': ['admin', 'manager', 'employe', 'client'],
  '/ai-studio': ['admin', 'manager', 'employe', 'client'],
  '/settings': ['admin', 'manager', 'employe', 'client'],
}

export function getAllowedPaths(role: Role): string[] {
  return SIDEBAR_NAV.filter((r) => r.allowedRoles.includes(role)).map((r) => r.path)
}

export function isPathAllowed(pathname: string, role: Role): boolean {
  for (const [path, roles] of Object.entries(ROUTE_ACCESS)) {
    const pattern = path.replace(/:[\w]+/g, '[^/]+')
    const regex = new RegExp(`^${pattern}$`)
    if (regex.test(pathname) && roles.includes(role)) return true
  }
  return false
}
