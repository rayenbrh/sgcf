import { cn } from '@/lib/utils'

export type StatusBadgeVariant =
  | 'pending'
  | 'overdue'
  | 'ready'
  | 'invoiced'
  | 'paid'
  | 'done'
  | 'draft'
  | 'cancelled'
  | 'sent'
  | 'neutral'

const VARIANTS: Record<StatusBadgeVariant, string> = {
  pending: 'bg-status-infoBg text-status-info dark:bg-blue-900/30 dark:text-blue-300',
  overdue: 'bg-status-dangerBg text-status-danger',
  ready: 'bg-status-warningBg text-status-warning',
  invoiced: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  paid: 'bg-status-successBg text-status-success',
  done: 'bg-status-successBg text-status-success',
  draft: 'bg-app-surface2 text-content-secondary',
  cancelled: 'bg-status-dangerBg text-status-danger',
  sent: 'bg-app-surface2 text-content-secondary',
  neutral: 'bg-app-surface2 text-content-secondary',
}

export function StatusBadge({
  children,
  variant,
  className,
}: {
  children: React.ReactNode
  variant: StatusBadgeVariant
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
