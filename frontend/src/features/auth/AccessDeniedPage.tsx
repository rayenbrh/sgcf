import { Link } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'

export function AccessDeniedPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <ShieldOff className="h-16 w-16 text-rose-500" />
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Accès refusé</h1>
      <p className="mt-2 max-w-md text-slate-500">Vous n'avez pas les droits pour accéder à cette page.</p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-glow"
      >
        Retour au tableau de bord
      </Link>
    </div>
  )
}
