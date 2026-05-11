import { useAuthStore } from '@/store/auth.store'
import type { Role } from '@/types'

export function useCanAccessRoute(allowedRoles: Role[]): boolean {
  const user = useAuthStore((s) => s.user)
  if (!user) {
    return false
  }
  return allowedRoles.includes(user.role)
}
