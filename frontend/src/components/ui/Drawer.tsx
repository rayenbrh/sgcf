import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { Button } from './Button'
import { cn } from '@/lib/utils'

interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  side?: 'left' | 'right'
  className?: string
}

export function Drawer({ open, onClose, title, children, side = 'right', className }: DrawerProps) {
  useEffect(() => {
    if (!open) return
    const onEscape = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEscape)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onEscape)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
          onClick={onClose}
          aria-hidden
        />
        <motion.div
          role="dialog"
          initial={{ x: side === 'right' ? '100%' : '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: side === 'right' ? '100%' : '-100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className={cn(
            'relative z-10 flex w-full max-w-md flex-col rounded-l-3xl border-r border-slate-200/60 bg-white/95 shadow-panel backdrop-blur-md',
            side === 'right' ? 'ml-auto' : 'mr-auto rounded-l-none rounded-r-3xl border-r-0 border-l',
            className
          )}
          style={{ height: '100vh' }}
        >
          {title && (
            <div className="flex items-center justify-between border-b border-slate-200/60 p-5">
              <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
              <Button variant="ghost" size="sm" onClick={onClose} aria-label="Fermer">
                <X className="h-5 w-5" />
              </Button>
            </div>
          )}
          <div className="flex-1 overflow-auto p-5">{children}</div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
