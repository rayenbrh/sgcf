import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ContentContainerProps {
  children: ReactNode
  className?: string
}

export function ContentContainer({ children, className }: ContentContainerProps) {
  return (
    <div className={cn('mx-auto w-full max-w-[1440px] px-4 py-4 md:px-6 md:py-6 lg:px-8', className)}>{children}</div>
  )
}
