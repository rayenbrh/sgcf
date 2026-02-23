import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { GradientCard } from './GradientCard'
import { cn } from '@/lib/utils'

type StatVariant = 'blue' | 'rose' | 'violet' | 'teal'

const variantMap: StatVariant[] = ['blue', 'rose', 'violet', 'teal']

interface StatCardProps {
  title: string
  value: string | number
  icon?: ReactNode
  trend?: { value: number; label: string }
  variant?: StatVariant
  className?: string
}

export function StatCard({ title, value, icon, trend, variant, className }: StatCardProps) {
  const v = variant ?? variantMap[Math.abs(String(title).length) % 4]

  return (
    <GradientCard variant={v} className={cn('relative', className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{title}</p>
          <motion.p
            className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums"
            initial={false}
          >
            {value}
          </motion.p>
          {trend && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {trend.value > 0 ? '+' : ''}{trend.value} {trend.label}
            </p>
          )}
        </div>
        {icon && (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-glass dark:bg-slate-700/80 shadow-soft backdrop-blur-md">
            <span className="text-primary-600 dark:text-primary-400">{icon}</span>
          </div>
        )}
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-slate-200/50 dark:via-slate-600/50 to-transparent" aria-hidden />
    </GradientCard>
  )
}
