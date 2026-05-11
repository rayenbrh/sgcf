import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Building2, Eye, EyeOff, Lock, Mail, Loader2, AlertCircle } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { ApiError } from '@/lib/api'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
})

type FormData = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const user = useAuthStore((s) => s.user)
  const isLoadingBoot = useAuthStore((s) => s.isLoading)

  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    setValue,
  } = useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const emailVal = watch('email')
  const passwordVal = watch('password')
  const canSubmit = Boolean(emailVal?.trim()) && Boolean(passwordVal?.length)

  useEffect(() => {
    if (!isLoadingBoot && user) {
      navigate('/dashboard', { replace: true })
    }
  }, [isLoadingBoot, user, navigate])

  const onSubmit = async (data: FormData): Promise<void> => {
    setBanner(null)
    setLoading(true)
    try {
      await login(data.email, data.password)
      navigate('/dashboard', { replace: true })
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Serveur inaccessible. Vérifiez votre connexion.'
      setBanner(msg)
      setValue('password', '')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden md:flex-row bg-app-bg">
      <div className="hidden h-full w-1/2 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-primary-dark via-primary to-primary-light md:flex relative">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-20 top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute right-0 bottom-40 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        </div>
        <div className="relative z-10 flex flex-col items-center px-8 text-center">
          <Building2 className="h-16 w-16 text-white" strokeWidth={1.25} />
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.3em] text-white/70">BIENVENUE SUR</p>
          <h1 className="mt-2 text-6xl font-bold tracking-tight text-white">SGCF</h1>
          <div className="mx-auto my-4 h-0.5 w-16 bg-white/40" />
          <p className="max-w-[220px] text-sm text-white/70">Système de Gestion Comptable</p>
          <p className="max-w-[220px] text-sm text-white/70">et Financière</p>
          <div className="mt-10 flex w-full max-w-sm justify-between gap-4 text-center text-xs text-white/60">
            <div>
              <p className="font-semibold text-white">1</p>
              <p>Cabinet</p>
            </div>
            <div>
              <p className="font-semibold text-white">∞</p>
              <p>Clients</p>
            </div>
            <div>
              <p className="font-semibold text-white">10+</p>
              <p>Années</p>
            </div>
          </div>
        </div>
        <svg className="absolute bottom-0 left-0 right-0 text-white/10" viewBox="0 0 1440 120" aria-hidden>
          <path d="M0,60 C360,120 1080,0 1440,60 L1440,120 L0,120 Z" fill="currentColor" opacity="0.05" />
          <path d="M0,80 C480,20 960,140 1440,80 L1440,120 L0,120 Z" fill="currentColor" opacity="0.08" />
        </svg>
      </div>

      <div className="flex flex-1 flex-col bg-app-surface">
        <div className="h-2 bg-primary md:hidden" />
        <div className="flex flex-1 items-center justify-center p-6 md:p-12">
          <motion.div
            className="w-full max-w-[400px]"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <div className="mb-6 flex items-center justify-center gap-2 md:hidden">
              <Building2 className="h-8 w-8 text-primary" />
              <span className="text-xl font-bold text-primary">SGCF</span>
            </div>

            <h2 className="text-2xl font-bold text-content-primary">Connexion</h2>
            <p className="mt-1 text-sm text-content-muted">Accédez à votre espace comptable</p>

            {banner && (
              <motion.div
                animate={{ x: [0, -8, 8, -8, 0] }}
                transition={{ duration: 0.4 }}
                className="mt-4 flex items-start gap-2 rounded-md border border-status-danger bg-status-dangerBg p-3 text-sm text-status-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{banner}</span>
              </motion.div>
            )}

            <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-content-secondary">
                  Adresse e-mail
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="vous@exemple.fr"
                    className="pl-10"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-content-secondary">
                  Mot de passe
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
                  <Input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="pl-10 pr-10"
                    error={errors.password?.message}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center text-content-muted hover:text-content-primary"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-content-secondary">
                <input type="checkbox" className="rounded border-border-input" />
                Se souvenir de moi
              </label>

              <button
                type="submit"
                disabled={loading || !canSubmit}
                className={cn(
                  'flex w-full min-h-[44px] items-center justify-center gap-2 rounded-md py-2.5 text-sm font-medium text-white transition-colors',
                  'bg-primary hover:bg-primary-light active:bg-primary-dark',
                  'disabled:cursor-not-allowed disabled:opacity-60'
                )}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Connexion en cours...
                  </>
                ) : (
                  'Se connecter'
                )}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-content-muted">Accès réservé aux utilisateurs autorisés.</p>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
