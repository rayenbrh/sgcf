import { type LucideIcon } from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

export type StatCardVariant =
  | 'clients'
  | 'companies'
  | 'pendingDue'
  | 'overdue'
  | 'revenue'
  | 'unpaidInvoices'

const variantClass: Record<StatCardVariant, string> = {
  clients: 'bg-gradient-to-br from-blue-400/90 to-blue-600/90',
  companies: 'bg-gradient-to-br from-indigo-400/90 to-indigo-600/90',
  pendingDue: 'bg-gradient-to-br from-amber-400/90 to-orange-500/90',
  overdue: 'bg-gradient-to-br from-red-400/90 to-rose-600/90',
  revenue: 'bg-gradient-to-br from-emerald-400/90 to-teal-600/90',
  unpaidInvoices: 'bg-gradient-to-br from-purple-400/90 to-violet-600/90',
}

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  variant: StatCardVariant
  trend?: { value: number; label: string }
  className?: string
}

export function StatCard({ title, value, icon: Icon, variant, trend, className }: StatCardProps) {
  return (
    <motion.div
      initial={false}
      className={cn(
        'clay-stat relative overflow-hidden p-5 text-white shadow-lg',
        variantClass[variant],
        className
      )}
    >
      <Icon
        className="pointer-events-none absolute right-4 top-4 h-12 w-12 opacity-30"
        strokeWidth={1.5}
        aria-hidden
      />
      <p className="text-sm font-medium text-white/80">{title}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-white">{value}</p>
      {trend && (
        <p className="mt-1 text-xs text-white/70">
          {trend.value > 0 ? '+' : ''}
          {trend.value} {trend.label}
        </p>
      )}
    </motion.div>
  )
}
