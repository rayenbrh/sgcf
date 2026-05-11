import { Link } from 'react-router-dom'
import { Plus, Search, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { PageHeader, EmptyState, Input, Modal, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/store/useToastStore'
import { api } from '@/lib/api'
import { clientFullName, mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatusBadge } from '@/components/ui/StatusBadge'

interface ClientRow {
  _id: string
  firstName: string
  lastName: string
  email: string
  isActive: boolean
}

export function ClientsListPage() {
  const user = useAuthStore((s) => s.user)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page] = useState(1)
  const [clients, setClients] = useState<ClientRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)

  const canCreate = user?.role === 'admin' || user?.role === 'manager'

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search), 300)
    return () => window.clearTimeout(t)
  }, [search])

  const load = useCallback(() => {
    setLoading(true)
    void api
      .get<ClientRow[]>('/clients', {
        page,
        limit: 50,
        search: debounced.trim() || undefined,
      })
      .then((res) => {
        if (res.success && res.data) {
          setClients(res.data)
          if (res.pagination) {
            setTotal(res.pagination.total)
          }
        }
      })
      .finally(() => setLoading(false))
  }, [page, debounced])

  useEffect(() => {
    load()
  }, [load])

  const handleCreateClient = async (): Promise<void> => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      return
    }
    setSaving(true)
    try {
      await api.post('/clients', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
      })
      toast('success', 'Client créé')
      setFirstName('')
      setLastName('')
      setEmail('')
      setModalOpen(false)
      load()
    } catch {
      toast('error', 'Impossible de créer le client')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Clients & Sociétés"
        description="Liste des clients"
        breadcrumbs={[{ label: 'Clients' }]}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-10 min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-content-inverse hover:bg-primary-light"
            >
              <Plus className="h-4 w-4" />
              Créer client
            </button>
          ) : null
        }
      />
      <Card>
        <CardContent className="p-4">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
            <Input
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : clients.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Aucun client enregistré"
              description="Ajoutez votre premier client pour commencer à gérer ses dossiers."
              action={
                canCreate
                  ? {
                      label: 'Ajouter un client',
                      onClick: () => setModalOpen(true),
                      icon: Plus,
                    }
                  : undefined
              }
            />
          ) : (
            <>
              <p className="mb-3 text-xs text-content-muted">{total} résultat(s)</p>
              <ul className="divide-y divide-border md:hidden">
                {clients.map((c) => (
                  <li key={mongoId(c._id)}>
                    <Link
                      to={`/clients/${mongoId(c._id)}`}
                      className="flex flex-col gap-1 py-4 hover:bg-app-hover rounded-md px-2 -mx-2"
                    >
                      <span className="font-medium text-content-primary">{clientFullName(c)}</span>
                      <span className="text-sm text-content-muted">{c.email}</span>
                      <StatusBadge variant={c.isActive ? 'paid' : 'cancelled'}>
                        {c.isActive ? 'Actif' : 'Inactif'}
                      </StatusBadge>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-app-surface2">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                        Nom
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                        Email
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                        Statut
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c) => (
                      <tr key={mongoId(c._id)} className="border-b border-border hover:bg-app-hover">
                        <td className="px-4 py-3">
                          <Link to={`/clients/${mongoId(c._id)}`} className="font-medium text-primary hover:underline">
                            {clientFullName(c)}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-content-secondary">{c.email}</td>
                        <td className="px-4 py-3">
                          <StatusBadge variant={c.isActive ? 'paid' : 'cancelled'}>
                            {c.isActive ? 'Actif' : 'Inactif'}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Créer un client">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-content-secondary">Prénom</label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="mt-1" placeholder="Prénom" />
          </div>
          <div>
            <label className="block text-sm font-medium text-content-secondary">Nom</label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="mt-1" placeholder="Nom" />
          </div>
          <div>
            <label className="block text-sm font-medium text-content-secondary">Email</label>
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              className="mt-1"
              placeholder="email@exemple.fr"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Annuler
            </Button>
            <Button onClick={() => void handleCreateClient()} disabled={saving || !firstName.trim() || !lastName.trim() || !email.trim()}>
              Créer
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
