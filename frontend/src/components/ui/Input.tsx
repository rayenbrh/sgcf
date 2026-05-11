import { forwardRef, type InputHTMLAttributes } from 'react'
import { AlertCircle, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: LucideIcon
  rightIcon?: LucideIcon
  onRightIconClick?: () => void
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      leftIcon: LeftIcon,
      rightIcon: RightIcon,
      onRightIconClick,
      className,
      ...props
    },
    ref
  ) => {
    return (
      <div className="space-y-1">
        {label && (
          <label className="block text-sm font-medium text-content-secondary">
            {label}
            {props.required && <span className="ml-1 text-status-danger">*</span>}
          </label>
        )}
        <div className="relative">
          {LeftIcon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <LeftIcon size={16} className="text-content-muted" />
            </div>
          )}
          <input
            ref={ref}
            className={cn(
              'input-glass w-full rounded-xl py-2.5 text-sm text-content-primary',
              LeftIcon ? 'pl-10' : 'pl-3.5',
              RightIcon ? 'pr-10' : 'pr-3.5',
              error
                ? 'border-status-danger/60 focus:ring-status-danger/30'
                : 'border-border-input focus:border-border-focus focus:ring-primary',
              className
            )}
            aria-invalid={error ? 'true' : 'false'}
            {...props}
          />
          {RightIcon && (
            <button
              type="button"
              onClick={onRightIconClick}
              aria-label="Action champ"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted transition-colors hover:text-content-primary"
            >
              <RightIcon size={16} />
            </button>
          )}
        </div>
        {error && (
          <p className="flex items-center gap-1 text-xs text-status-danger">
            <AlertCircle size={12} />
            {error}
          </p>
        )}
        {hint && !error && <p className="text-xs text-content-muted">{hint}</p>}
      </div>
    )
  }
)
Input.displayName = 'Input'
