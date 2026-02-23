import { useAuthStore } from '@/store/useStore'
import { AdminDashboard } from './AdminDashboard'
import { ManagerDashboard } from './ManagerDashboard'
import { EmployeDashboard } from './EmployeDashboard'
import { ClientDashboard } from './ClientDashboard'

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)

  if (!user) return null
  if (user.role === 'admin') return <AdminDashboard />
  if (user.role === 'manager') return <ManagerDashboard />
  if (user.role === 'employe') return <EmployeDashboard />
  return <ClientDashboard />
}
