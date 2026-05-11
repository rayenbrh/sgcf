import { Modal } from './Modal'
import { Button } from './Button'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning'
  isLoading?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  variant = 'danger',
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-content-secondary">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
          {cancelLabel}
        </Button>
        <button
          type="button"
          disabled={isLoading}
          onClick={onConfirm}
          className={cn(
            'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-60',
            variant === 'danger' &&
              'bg-gradient-to-r from-rose-600 to-rose-500 shadow-md hover:from-rose-500 hover:to-rose-400',
            variant === 'warning' &&
              'bg-gradient-to-r from-amber-600 to-amber-500 shadow-md hover:from-amber-500 hover:to-amber-400',
          )}
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
