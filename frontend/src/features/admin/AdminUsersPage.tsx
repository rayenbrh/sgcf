import { useCallback, useEffect, useState } from 'react'
import { PageHeader, Button, Input, Modal, RolePill, Badge, EmptyState, ConfirmDialog } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { toast } from '@/store/useToastStore'
import { UserPlus, Search, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { api } from '@/lib/api'
import type { Role } from '@/types'
import { Skeleton } from '@/components/ui/Skeleton'

const schema = z
  .object({
    name: z.string().min(1, 'Requis'),
    email: z.string().email('Email invalide'),
    password: z.string().optional(),
    role: z.enum(['admin', 'manager', 'employe', 'client']),
  })
  .superRefine((data, ctx) => {
    if (data.password !== undefined && data.password !== '' && data.password.length < 8) {
      ctx.addIssue({ code: 'custom', message: '8 caractères minimum', path: ['password'] })
    }
  })

type FormData = z.infer<typeof schema>

interface RowUser {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
}

function mapApiRole(r: string): Role {
  if (r === 'employee') {
    return 'employe'
  }
  if (r === 'admin' || r === 'manager' || r === 'employe' || r === 'client') {
    return r
  }
  return 'employe'
}

function toRowUser(raw: Record<string, unknown>): RowUser {
  const rawId = raw._id
  const id =
    typeof rawId === 'string'
      ? rawId
      : rawId && typeof rawId === 'object' && 'toString' in rawId
        ? String((rawId as { toString: () => string }).toString())
        : ''
  return {
    id,
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    role: mapApiRole(String(raw.role ?? 'employe')),
    isActive: Boolean(raw.isActive ?? true),
  }
}

function toApiRole(r: Role): 'admin' | 'manager' | 'employee' | 'client' {
  return r === 'employe' ? 'employee' : r
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<RowUser[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [confirmSuspend, setConfirmSuspend] = useState<string | null>(null)
  const [suspendLoading, setSuspendLoading] = useState(false)
  const [confirmReactivate, setConfirmReactivate] = useState<string | null>(null)
  const [reactivateLoading, setReactivateLoading] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', role: 'employe' },
  })

  const load = useCallback(() => {
    setLoading(true)
    void api
      .get<Record<string, unknown>[]>('/users', { page: 1, limit: 100 })
      .then((res) => {
        if (res.success && res.data) {
          setUsers(res.data.map((u) => toRowUser(u)))
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = users.filter(
    (u) => !search || u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()),
  )

  const onSubmit = async (data: FormData): Promise<void> => {
    try {
      if (editId) {
        await api.patch(`/users/${editId}`, {
          name: data.name,
          role: toApiRole(data.role),
        })
        toast('success', 'Utilisateur mis à jour')
      } else {
        const pwd = data.password?.trim()
        if (!pwd || pwd.length < 8) {
          toast('error', 'Mot de passe requis (8 caractères minimum).')
          return
        }
        await api.post('/users', {
          name: data.name,
          email: data.email,
          password: pwd,
          role: toApiRole(data.role),
        })
        toast('success', 'Utilisateur créé')
      }
      setModalOpen(false)
      setEditId(null)
      reset()
      load()
    } catch {
      toast('error', 'Opération impossible')
    }
  }

  const openEdit = (id: string): void => {
    const u = users.find((x) => x.id === id)
    if (u) {
      reset({ name: u.name, email: u.email, password: '', role: u.role })
      setEditId(id)
      setModalOpen(true)
    }
  }

  const handleSuspend = async (id: string): Promise<void> => {
    setSuspendLoading(true)
    try {
      await api.post(`/users/${id}/deactivate`, {})
      toast('success', 'Utilisateur désactivé')
      setConfirmSuspend(null)
      load()
    } catch {
      toast('error', 'Action impossible')
    } finally {
      setSuspendLoading(false)
    }
  }

  const handleReactivate = async (id: string): Promise<void> => {
    setReactivateLoading(true)
    try {
      await api.post(`/users/${id}/reactivate`, {})
      toast('success', 'Utilisateur réactivé')
      setConfirmReactivate(null)
      load()
    } catch {
      toast('error', 'Action impossible')
    } finally {
      setReactivateLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Utilisateurs & Rôles"
        description="Gestion des comptes"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Utilisateurs' }]}
        actions={
          <Button
            onClick={() => {
              setEditId(null)
              reset({ name: '', email: '', password: '', role: 'employe' })
              setModalOpen(true)
            }}
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Créer utilisateur
          </Button>
        }
      />
      <Card>
        <CardContent className="p-0">
          <div className="border-b border-border p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
              <Input placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="Aucun utilisateur" description="Aucun résultat pour cette recherche." />
          ) : (
            <div className="table-glass overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-app-surface2">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase text-content-secondary">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase text-content-secondary">Email</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase text-content-secondary">Rôle</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase text-content-secondary">Statut</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase text-content-secondary">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} className="border-b border-border hover:bg-app-hover">
                      <td className="px-4 py-3 font-medium text-content-primary">{u.name}</td>
                      <td className="px-4 py-3 text-content-secondary">{u.email}</td>
                      <td className="px-4 py-3">
                        <RolePill role={u.role} />
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'actif' : 'inactif'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => openEdit(u.id)} className="mr-2 text-primary hover:underline">
                          Modifier
                        </button>
                        {u.isActive ? (
                          <button type="button" onClick={() => setConfirmSuspend(u.id)} className="text-status-danger hover:underline">
                            Désactiver
                          </button>
                        ) : (
                          <button type="button" onClick={() => setConfirmReactivate(u.id)} className="text-status-success hover:underline">
                            Réactiver
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setEditId(null); }} title={editId ? 'Modifier utilisateur' : 'Créer utilisateur'}>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div>
            <label htmlFor="u-name" className="block text-sm font-medium text-content-primary">
              Nom
            </label>
            <Input id="u-name" {...register('name')} className="mt-1" />
            {errors.name ? <p className="mt-1 text-sm text-status-danger">{errors.name.message}</p> : null}
          </div>
          <div>
            <label htmlFor="u-email" className="block text-sm font-medium text-content-primary">
              Email
            </label>
            <Input id="u-email" {...register('email')} type="email" className="mt-1" disabled={!!editId} />
            {errors.email ? <p className="mt-1 text-sm text-status-danger">{errors.email.message}</p> : null}
          </div>
          {!editId ? (
            <div>
              <label htmlFor="u-pwd" className="block text-sm font-medium text-content-primary">
                Mot de passe
              </label>
              <Input id="u-pwd" {...register('password')} type="password" autoComplete="new-password" className="mt-1" />
              {errors.password ? <p className="mt-1 text-sm text-status-danger">{errors.password.message}</p> : null}
            </div>
          ) : null}
          <div>
            <label htmlFor="u-role" className="block text-sm font-medium text-content-primary">
              Rôle
            </label>
            <select id="u-role" {...register('role')} className="mt-1 w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary">
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="employe">Employé</option>
              <option value="client">Client</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit">Enregistrer</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmSuspend}
        onClose={() => setConfirmSuspend(null)}
        onConfirm={() => {
          if (confirmSuspend) {
            void handleSuspend(confirmSuspend)
          }
        }}
        title="Désactiver l'utilisateur"
        message="Êtes-vous sûr de vouloir désactiver cet utilisateur ?"
        confirmLabel="Désactiver"
        isLoading={suspendLoading}
      />
      <ConfirmDialog
        open={!!confirmReactivate}
        onClose={() => setConfirmReactivate(null)}
        onConfirm={() => {
          if (confirmReactivate) {
            void handleReactivate(confirmReactivate)
          }
        }}
        title="Réactiver l'utilisateur"
        message="Êtes-vous sûr de vouloir réactiver cet utilisateur ?"
        confirmLabel="Réactiver"
        isLoading={reactivateLoading}
      />
    </>
  )
}
