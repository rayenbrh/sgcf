import { Badge } from './Badge'
import type { Role } from '@/types'
import { cn } from '@/lib/utils'

const roleLabels: Record<Role, string> = {
  admin: 'Admin',
  manager: 'Manager',
  employe: 'Employé',
  client: 'Client',
}

const roleVariants: Record<Role, 'default' | 'success' | 'warning' | 'outline'> = {
  admin: 'default',
  manager: 'success',
  employe: 'warning',
  client: 'outline',
}

interface RolePillProps {
  role: Role
  className?: string
}

export function RolePill({ role, className }: RolePillProps) {
  return (
    <Badge variant={roleVariants[role]} className={cn('', className)}>
      {roleLabels[role]}
    </Badge>
  )
}
