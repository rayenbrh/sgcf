import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { isPathAllowed } from '@/app/routes'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!isPathAllowed(location.pathname, user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
