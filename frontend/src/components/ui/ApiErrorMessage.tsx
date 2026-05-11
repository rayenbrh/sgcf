import { AlertCircle } from 'lucide-react'

export interface ApiErrorMessageProps {
  error: string | null
  onRetry?: () => void
  className?: string
}

export function ApiErrorMessage({ error, onRetry, className }: ApiErrorMessageProps) {
  if (!error) return null
  return (
    <div
      className={`glass flex items-start gap-3 rounded-xl border border-status-danger/30 p-4 ${className ?? ''}`}
    >
      <AlertCircle size={18} className="mt-0.5 shrink-0 text-status-danger" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-status-danger">{error}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 text-xs text-content-muted underline transition-colors hover:text-content-primary"
        >
          Réessayer
        </button>
      )}
    </div>
  )
}
