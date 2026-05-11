import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-md bg-app-surface2', className)} {...props} />
}

export function SkeletonText({
  lines = 1,
  className = '',
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="h-4 rounded bg-app-surface2 animate-pulse"
          style={{ width: i === lines - 1 && lines > 1 ? '60%' : '100%' }}
        />
      ))}
    </div>
  )
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={`clay space-y-3 p-5 ${className}`}>
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 animate-pulse rounded-xl bg-app-surface2" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 animate-pulse rounded bg-app-surface2" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-app-surface2" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 animate-pulse rounded bg-app-surface2" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-app-surface2" />
      </div>
    </div>
  )
}

export function SkeletonTable({
  rows = 5,
  cols = 4,
}: {
  rows?: number
  cols?: number
}) {
  return (
    <div className="table-glass">
      <div className="flex gap-4 border-b border-border/50 p-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-3 flex-1 animate-pulse rounded bg-app-surface2" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 border-b border-border/30 p-4">
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={c}
              className="h-4 flex-1 animate-pulse rounded bg-app-surface2"
              style={{ opacity: 1 - r * 0.1 }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export function SkeletonKPI() {
  return (
    <div className="clay-stat space-y-3 bg-gradient-to-br from-app-surface2 to-app-surface p-5">
      <div className="h-3 w-1/2 animate-pulse rounded bg-white/20" />
      <div className="h-8 w-3/4 animate-pulse rounded bg-white/20" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-white/20" />
    </div>
  )
}
