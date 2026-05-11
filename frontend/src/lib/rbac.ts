import { isPathAllowed } from '@/app/routes'
import type { Role } from '@/types'

export function canAccessPath(pathname: string, role: Role): boolean {
  return isPathAllowed(pathname, role)
}
