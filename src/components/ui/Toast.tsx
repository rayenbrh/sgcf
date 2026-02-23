import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react'
import { useToastStore } from '@/store/useToastStore'

export type ToastType = 'success' | 'error' | 'info'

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
  info: AlertCircle,
}

export function ToastContainer({ toasts, removeToast }: ToastProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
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
    const t = setTimeout(onClose, 4000)
    return () => clearTimeout(t)
  }, [onClose])

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl2 border px-4 py-3 shadow-card backdrop-blur-md transition-all duration-200',
        item.type === 'success' && 'border-emerald-200/60 bg-white/95',
        item.type === 'error' && 'border-rose-200/60 bg-white/95',
        item.type === 'info' && 'border-primary-200/60 bg-white/95',
        visible ? 'opacity-100' : 'opacity-0'
      )}
    >
      <Icon
        className={cn(
          'h-5 w-5 shrink-0',
          item.type === 'success' && 'text-emerald-600',
          item.type === 'error' && 'text-rose-600',
          item.type === 'info' && 'text-indigo-600'
        )}
      />
      <p className="text-sm font-medium text-slate-800">{item.message}</p>
      <button type="button" onClick={onClose} className="ml-2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600" aria-label="Fermer">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

// Re-export for convenience
export function useToastState() {
  const toasts = useToastStore((s) => s.toasts)
  const remove = useToastStore((s) => s.remove)
  return [toasts, remove] as const
}