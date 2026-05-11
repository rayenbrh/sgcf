import { useAuthStore } from '@/store/auth.store'
import { ExecutiveDashboard } from './ExecutiveDashboard'
import { EmployeePortalDashboard } from './EmployeePortalDashboard'
import { ClientPortalDashboard } from './ClientPortalDashboard'

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)

  if (!user) {
    return null
  }
  if (user.role === 'admin' || user.role === 'manager') {
    return <ExecutiveDashboard />
  }
  if (user.role === 'employe') {
    return <EmployeePortalDashboard />
  }
  return <ClientPortalDashboard />
}
