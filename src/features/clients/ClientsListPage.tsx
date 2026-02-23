import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, EmptyState, Input, Modal, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuthStore } from '@/store/useStore'
import { useFilteredClients } from '@/store/useStore'
import { useAppStore } from '@/store/useStore'
import { toast } from '@/store/useToastStore'
import { Building2 } from 'lucide-react'

export function ClientsListPage() {
  const user = useAuthStore((s) => s.user)
  const clients = useFilteredClients()
  const addClient = useAppStore((s) => s.addClient)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const canCreate = user?.role === 'admin' || user?.role === 'manager'
  const filtered = clients.filter(
    (c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.email.toLowerCase().includes(search.toLowerCase())
  )

  const handleCreateClient = () => {
    if (!newName.trim() || !newEmail.trim()) return
    addClient({ name: newName.trim(), email: newEmail.trim() })
    toast('success', 'Client créé')
    setNewName('')
    setNewEmail('')
    setModalOpen(false)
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
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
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
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-12 w-12" />}
              title="Aucun client"
              description="Aucun client ne correspond à votre recherche."
              action={canCreate ? <button type="button" onClick={() => setModalOpen(true)} className="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground">Créer un client</button> : undefined}
            />
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/clients/${c.id}`}
                    className="flex items-center justify-between py-4 hover:bg-gray-50 px-2 -mx-2 rounded-xl"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{c.name}</p>
                      <p className="text-sm text-muted">{c.email}</p>
                    </div>
                    <span className="text-sm text-muted">{c.companies.length} société(s)</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Créer un client">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Nom</label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} className="mt-1" placeholder="Nom du client" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} type="email" className="mt-1" placeholder="email@exemple.fr" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button onClick={handleCreateClient} disabled={!newName.trim() || !newEmail.trim()}>Créer</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
