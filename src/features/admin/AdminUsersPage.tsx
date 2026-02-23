import { useState } from 'react'
import { PageHeader, Button, Input, Modal, RolePill, Badge, EmptyState, ConfirmDialog } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { toast } from '@/store/useToastStore'
import { UserPlus, Search } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

const schema = z.object({
  name: z.string().min(1, 'Requis'),
  email: z.string().email('Email invalide'),
  role: z.enum(['admin', 'manager', 'employe', 'client']),
})

type FormData = z.infer<typeof schema>

export function AdminUsersPage() {
  const users = useAppStore((s) => s.users)
  const addUser = useAppStore((s) => s.addUser)
  const updateUser = useAppStore((s) => s.updateUser)
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [confirmSuspend, setConfirmSuspend] = useState<string | null>(null)

  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<FormData>({
    defaultValues: { name: '', email: '', role: 'employe' },
  })

  const filtered = users.filter(
    (u) => !search || u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
  )

  const onSubmit = (data: FormData) => {
    const result = schema.safeParse(data)
    if (!result.success) {
      result.error.errors.forEach((e) => {
        const path = e.path[0] as keyof FormData
        setError(path, { message: e.message })
      })
      return
    }
    const d = result.data
    if (editId) {
      updateUser(editId, d)
      toast('success', 'Utilisateur mis à jour')
    } else {
      addUser({ ...d, status: 'active' })
      toast('success', 'Utilisateur créé')
    }
    setModalOpen(false)
    setEditId(null)
    reset()
  }

  const openEdit = (id: string) => {
    const u = users.find((x) => x.id === id)
    if (u) {
      reset({ name: u.name, email: u.email, role: u.role })
      setEditId(id)
      setModalOpen(true)
    }
  }

  const handleSuspend = (id: string) => {
    updateUser(id, { status: 'suspended' })
    toast('success', 'Utilisateur suspendu')
    setConfirmSuspend(null)
  }

  return (
    <>
      <PageHeader
        title="Utilisateurs & Rôles"
        description="Gestion des comptes"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Utilisateurs' }]}
        actions={
          <Button onClick={() => { setEditId(null); reset(); setModalOpen(true); }}>
            <UserPlus className="mr-2 h-4 w-4" />
            Créer utilisateur
          </Button>
        }
      />
      <Card>
        <CardContent className="p-0">
          <div className="border-b border-slate-200/60 p-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="Aucun utilisateur" description="Aucun résultat." />
          ) : (
            <div className="table-wrapper-rounded overflow-x-auto">
              <table className="table-modern">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id}>
                      <td className="font-medium text-slate-900">{u.name}</td>
                      <td className="text-slate-600">{u.email}</td>
                      <td><RolePill role={u.role} /></td>
                      <td><Badge variant={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge></td>
                      <td>
                        <button type="button" onClick={() => openEdit(u.id)} className="text-indigo-600 hover:underline mr-2">Modifier</button>
                        {u.status === 'active' && (
                          <button type="button" onClick={() => setConfirmSuspend(u.id)} className="text-rose-600 hover:underline">Suspendre</button>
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Nom</label>
            <Input {...register('name')} className="mt-1" />
            {errors.name && <p className="mt-1 text-sm text-accent-red">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <Input {...register('email')} type="email" className="mt-1" disabled={!!editId} />
            {errors.email && <p className="mt-1 text-sm text-accent-red">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Rôle</label>
            <select {...register('role')} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="employe">Employé</option>
              <option value="client">Client</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button type="submit">Enregistrer</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmSuspend}
        onClose={() => setConfirmSuspend(null)}
        onConfirm={() => confirmSuspend && handleSuspend(confirmSuspend)}
        title="Suspendre l'utilisateur"
        message="Êtes-vous sûr de vouloir suspendre cet utilisateur ?"
        confirmLabel="Suspendre"
      />
    </>
  )
}
