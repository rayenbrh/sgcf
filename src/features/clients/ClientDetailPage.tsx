import { useParams, Link } from 'react-router-dom'
import { useState } from 'react'
import { PageHeader, Button, EmptyState, Modal, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { useAuthStore } from '@/store/useStore'
import { toast } from '@/store/useToastStore'
import { Building2 } from 'lucide-react'

export function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>()
  const client = useAppStore((s) => s.clients.find((c) => c.id === clientId))
  const companies = useAppStore((s) => s.companies.filter((c) => c.clientId === clientId))
  const companyTypes = useAppStore((s) => s.companyTypes)
  const addCompany = useAppStore((s) => s.addCompany)
  const user = useAuthStore((s) => s.user)
  const canCreateCompany = user?.role === 'admin' || user?.role === 'manager'
  const [companyModalOpen, setCompanyModalOpen] = useState(false)
  const [newCompanyName, setNewCompanyName] = useState('')
  const [newCompanyTypeId, setNewCompanyTypeId] = useState(companyTypes[0]?.id ?? '')

  if (!client) return <div className="text-muted">Client introuvable.</div>

  const breadcrumbs = [
    { label: 'Clients', href: '/clients' },
    { label: client.name },
  ]

  return (
    <>
      <PageHeader
        title={client.name}
        description={client.email}
        breadcrumbs={breadcrumbs}
        actions={
          canCreateCompany ? (
            <Button onClick={() => setCompanyModalOpen(true)}>Créer société</Button>
          ) : null
        }
      />
      <Card>
        <CardContent className="p-0">
          <div className="flex border-b border-border">
            <Link
              to={`/clients/${clientId}`}
              className="px-4 py-3 text-sm font-medium text-primary border-b-2 border-primary"
            >
              Aperçu
            </Link>
            <Link to={`/clients/${clientId}?tab=societes`} className="px-4 py-3 text-sm font-medium text-muted hover:text-gray-900">
              Sociétés
            </Link>
            <Link to={`/clients/${clientId}?tab=echeances`} className="px-4 py-3 text-sm font-medium text-muted hover:text-gray-900">
              Échéances
            </Link>
            <Link to={`/clients/${clientId}?tab=factures`} className="px-4 py-3 text-sm font-medium text-muted hover:text-gray-900">
              Factures
            </Link>
            <Link to={`/clients/${clientId}?tab=documents`} className="px-4 py-3 text-sm font-medium text-muted hover:text-gray-900">
              Documents
            </Link>
          </div>
          <div className="p-5">
            <h3 className="font-semibold text-gray-900">Sociétés</h3>
            {companies.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-10 w-10" />}
                title="Aucune société"
                description="Ce client n'a pas encore de société."
              />
            ) : (
              <ul className="mt-3 space-y-2">
                {companies.map((co) => {
                  const type = companyTypes.find((t) => t.id === co.typeId)
                  return (
                    <li key={co.id}>
                      <Link to={`/companies/${co.id}`} className="flex items-center justify-between rounded-xl border border-border p-3 hover:bg-gray-50">
                        <span className="font-medium">{co.name}</span>
                        <span className="text-sm text-muted">{type?.name ?? '—'}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
      <Modal open={companyModalOpen} onClose={() => setCompanyModalOpen(false)} title="Créer une société">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Nom</label>
            <Input value={newCompanyName} onChange={(e) => setNewCompanyName(e.target.value)} className="mt-1" placeholder="Nom de la société" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Type</label>
            <select value={newCompanyTypeId} onChange={(e) => setNewCompanyTypeId(e.target.value)} className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm">
              {companyTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCompanyModalOpen(false)}>Annuler</Button>
            <Button onClick={() => { if (clientId && newCompanyName.trim()) { addCompany({ clientId, name: newCompanyName.trim(), typeId: newCompanyTypeId }); toast('success', 'Société créée'); setCompanyModalOpen(false); setNewCompanyName(''); }} } disabled={!newCompanyName.trim()}>Créer</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
