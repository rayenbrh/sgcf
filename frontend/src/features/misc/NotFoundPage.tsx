import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
      <h1 className="text-4xl font-bold text-content-primary">404</h1>
      <p className="mt-2 text-content-secondary">Page introuvable.</p>
      <Link to="/dashboard" className="mt-6 text-sm font-medium text-primary hover:underline">
        Retour au tableau de bord
      </Link>
    </div>
  )
}
