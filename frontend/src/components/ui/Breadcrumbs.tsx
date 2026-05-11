import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface BreadcrumbItem {
  label: string
  href?: string
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[]
  className?: string
}

export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  return (
    <nav aria-label="Fil d'Ariane" className={cn('flex items-center gap-1.5 text-sm text-slate-500', className)}>
      <Link to="/dashboard" className="transition-colors hover:text-indigo-600">
        Accueil
      </Link>
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          {item.href && i < items.length - 1 ? (
            <Link to={item.href} className="transition-colors hover:text-indigo-600">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-slate-700">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
