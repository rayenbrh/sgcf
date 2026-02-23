import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-full font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
          {
            'bg-gradient-to-r from-primary-500 to-primary-700 text-white shadow-soft hover:shadow-glow dark:from-primary-600 dark:to-primary-800': variant === 'primary',
            'border border-slate-200/80 dark:border-slate-600 bg-surface dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-primary-50 dark:hover:bg-slate-700 hover:border-primary-200 dark:hover:border-slate-500': variant === 'secondary',
            'border border-slate-200/80 dark:border-slate-600 bg-transparent dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50': variant === 'outline',
            'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700': variant === 'ghost',
            'bg-gradient-to-r from-rose-500 to-red-500 dark:from-rose-600 dark:to-red-600 text-white shadow-soft hover:shadow-glow-rose': variant === 'danger',
          },
          {
            'h-8 px-4 text-sm': size === 'sm',
            'h-10 px-5 text-sm': size === 'md',
            'h-11 px-6 text-base': size === 'lg',
          },
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
export { Button }
