import { type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
    icon?: LucideIcon
  }
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = 'md',
  className,
}: EmptyStateProps) {
  const sizes = {
    sm: { container: 'py-8', icon: 32, title: 'text-sm', desc: 'text-xs' },
    md: { container: 'py-12', icon: 40, title: 'text-base', desc: 'text-sm' },
    lg: { container: 'py-20', icon: 56, title: 'text-lg', desc: 'text-base' },
  }
  const s = sizes[size]
  const ActionIcon = action?.icon

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 text-center',
        s.container,
        className
      )}
    >
      {Icon && (
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl glass shadow-md">
          <Icon size={s.icon} className="text-content-muted opacity-60" strokeWidth={1.5} />
        </div>
      )}
      <p className={cn(s.title, 'mb-1 font-semibold text-content-secondary')}>{title}</p>
      {description && (
        <p
          className={cn(
            s.desc,
            'mb-4 max-w-[280px] leading-relaxed text-content-muted'
          )}
        >
          {description}
        </p>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="btn-glass-primary mt-2 flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white"
        >
          {ActionIcon && <ActionIcon size={16} aria-hidden />}
          {action.label}
        </button>
      )}
    </div>
  )
}
