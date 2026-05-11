import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      const log = console.error
      log('ErrorBoundary caught:', error, info)
    }
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="clay m-4 flex flex-col items-center gap-4 rounded-2xl p-8 text-center">
            <AlertTriangle size={48} className="text-status-danger" />
            <h2 className="text-xl font-bold text-content-primary">Une erreur est survenue</h2>
            <p className="max-w-md text-sm text-content-secondary">
              {import.meta.env.DEV
                ? this.state.error?.message
                : 'Rechargez la page ou contactez le support.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-glass-primary rounded-xl px-6 py-2 text-sm text-white"
            >
              Recharger la page
            </button>
          </div>
        )
      )
    }
    return this.props.children
  }
}
