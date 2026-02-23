import { type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { statusBadgeClass } from '@/lib/statusColors'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'outline'
  /** Use unified status color (draft, sent, paid, overdue, pending, etc.). Overrides variant when set. */
  status?: string
}

function Badge({ className, variant = 'default', status, ...props }: BadgeProps) {
  const statusClass = status != null ? statusBadgeClass(status) : null
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium shadow-sm',
        statusClass ?? {
          'bg-gradient-to-r from-indigo-500/15 to-violet-500/15 text-indigo-700 ring-1 ring-indigo-500/20': variant === 'default',
          'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-800 ring-1 ring-emerald-500/20': variant === 'success',
          'bg-gradient-to-r from-amber-400/20 to-yellow-500/20 text-amber-800 ring-1 ring-amber-500/20': variant === 'warning',
          'bg-gradient-to-r from-rose-500/20 to-red-500/20 text-rose-800 ring-1 ring-rose-500/20': variant === 'danger',
          'border border-slate-200/80 bg-white/80 text-slate-600': variant === 'outline',
        },
        className
      )}
      {...props}
    />
  )
}
export { Badge }
