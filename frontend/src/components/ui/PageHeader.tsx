import { type ReactNode } from 'react'
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: string
  description?: string
  breadcrumbs?: BreadcrumbItem[]
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, description, breadcrumbs, actions, className }: PageHeaderProps) {
  return (
    <div className={cn('glass-sm mb-8 rounded-xl px-4 py-3 md:px-5', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} className="mb-3" />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-content-primary md:text-3xl">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-content-muted">{description}</p>}
        </div>
        {actions && <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">{actions}</div>}
      </div>
    </div>
  )
}
