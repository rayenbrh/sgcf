import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { CheckCircle, XCircle, AlertCircle, AlertTriangle, X } from 'lucide-react'
import { useToastStore } from '@/store/useToastStore'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastItem {
  id: string
  type: ToastType
  message: string
}

interface ToastProps {
  toasts: ToastItem[]
  removeToast: (id: string) => void
}

const icons = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: AlertCircle,
}

export function ToastContainer({ toasts, removeToast }: ToastProps) {
  return (
    <div className="fixed bottom-6 left-1/2 z-[9999] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-3 sm:left-auto sm:right-6 sm:translate-x-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ type: 'spring', damping: 24, stiffness: 300 }}
          >
            <Toast item={t} onClose={() => removeToast(t.id)} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function Toast({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const [visible, setVisible] = useState(false)
  const Icon = icons[item.type]

  useEffect(() => {
    setVisible(true)
    const t = window.setTimeout(onClose, 4000)
    return () => window.clearTimeout(t)
  }, [onClose])

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl px-4 py-3 shadow-lg backdrop-blur-md transition-all duration-200',
        'border border-border bg-app-surface/95 dark:bg-app-surface/90',
        visible ? 'opacity-100' : 'opacity-0',
        item.type === 'success' && 'border-emerald-500/30',
        item.type === 'error' && 'border-rose-500/35',
        item.type === 'warning' && 'border-amber-500/35',
        item.type === 'info' && 'border-primary/35',
      )}
    >
      <Icon
        className={cn(
          'h-5 w-5 shrink-0',
          item.type === 'success' && 'text-emerald-600 dark:text-emerald-400',
          item.type === 'error' && 'text-rose-600 dark:text-rose-400',
          item.type === 'warning' && 'text-amber-600 dark:text-amber-400',
          item.type === 'info' && 'text-primary',
        )}
      />
      <p className="min-w-0 flex-1 text-sm font-medium text-content-primary">{item.message}</p>
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 rounded-lg p-1.5 text-content-muted transition-colors hover:bg-app-hover hover:text-content-primary"
        aria-label="Fermer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

export function useToastState() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)
  return [toasts, remove] as const
}
