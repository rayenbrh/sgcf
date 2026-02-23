import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Building2, User, Shield, Users } from 'lucide-react'
import { useAuthStore } from '@/store/useStore'
import { useAppStore } from '@/store/useStore'
import { Button } from '@/components/ui/Button'
import type { Role } from '@/types'
import { toast } from '@/store/useToastStore'

const QUICK_ROLES: { role: Role; label: string; icon: typeof User }[] = [
  { role: 'admin', label: 'Admin', icon: Shield },
  { role: 'manager', label: 'Manager', icon: Building2 },
  { role: 'employe', label: 'Employé', icon: User },
  { role: 'client', label: 'Client', icon: Users },
]

export function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const users = useAppStore((s) => s.users)
  const [selectedUserId, setSelectedUserId] = useState('')

  const handleQuickLogin = (userId: string) => {
    login(userId)
    toast('success', 'Connexion réussie')
    navigate('/dashboard')
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md"
      >
        <div className="rounded-3xl border border-slate-200/60 bg-white/90 p-8 shadow-panel backdrop-blur-md">
          <div className="text-center">
            <h1 className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
              SGCF
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Système de Gestion Comptable et Financière
            </p>
          </div>
          <p className="mt-8 text-center text-sm text-slate-500">
            Connexion démo — choisir un rôle
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {QUICK_ROLES.map(({ role, label, icon: Icon }) => {
              const u = users.find((x) => x.role === role)
              if (!u) return null
              return (
                <Button
                  key={role}
                  variant="outline"
                  className="h-auto flex-col gap-2 py-4"
                  onClick={() => handleQuickLogin(u.id)}
                >
                  <Icon className="h-6 w-6" />
                  <span>Login as {label}</span>
                </Button>
              )
            })}
          </div>
          <div className="mt-6">
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Ou sélectionner un utilisateur
            </label>
            <select
              className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-4 py-2.5 text-sm text-slate-800 shadow-inner-soft focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              <option value="">-- Choisir --</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
            <Button
              className="mt-4 w-full"
              onClick={() => selectedUserId && handleQuickLogin(selectedUserId)}
              disabled={!selectedUserId}
            >
              Se connecter
            </Button>
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-slate-400">
          Aucune donnée n'est envoyée à un serveur.
        </p>
      </motion.div>
    </div>
  )
}
