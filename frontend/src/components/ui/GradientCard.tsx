import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

type GradientVariant = 'blue' | 'rose' | 'violet' | 'teal'

const gradientMap: Record<GradientVariant, string> = {
  blue: 'bg-gradient-stat-blue',
  rose: 'bg-gradient-stat-rose',
  violet: 'bg-gradient-stat-violet',
  teal: 'bg-gradient-stat-teal',
}

interface GradientCardProps {
  children: ReactNode
  variant?: GradientVariant
  className?: string
}

export function GradientCard({ children, variant = 'blue', className }: GradientCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'overflow-hidden rounded-2xl border border-white/20 dark:border-slate-600/50 bg-white/70 dark:bg-slate-800/60 p-5 shadow-card dark:shadow-dark-soft backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover dark:hover:shadow-dark-glow relative',
        className
      )}
    >
      <div className={cn('absolute inset-0 opacity-[0.08] dark:opacity-[0.12]', gradientMap[variant])} aria-hidden />
      <div className="relative">{children}</div>
    </motion.div>
  )
}
