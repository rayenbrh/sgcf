import { Link } from 'react-router-dom'
import { PageHeader, Badge, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { useFilteredClients } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'
import { FileText } from 'lucide-react'

const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  sent: 'Envoyée',
  paid: 'Payée',
  overdue: 'En retard',
}

export function InvoicesListPage() {
  const invoices = useAppStore((s) => s.invoices)
  const companies = useAppStore((s) => s.companies)
  const clients = useFilteredClients()
  const clientIds = new Set(clients.map((c) => c.id))
  const filtered = invoices.filter((i) => clientIds.has(i.clientId))

  return (
    <>
      <PageHeader title="Facturation" description="Liste des factures" breadcrumbs={[{ label: 'Factures' }]} />
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={<FileText className="h-12 w-12" />} title="Aucune facture" description="Aucune facture pour le moment." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((inv) => {
                const company = companies.find((c) => c.id === inv.companyId)
                return (
                  <li key={inv.id}>
                    <Link to={`/invoices/${inv.id}`} className="flex items-center justify-between p-5 hover:bg-gray-50">
                      <div>
                        <p className="font-medium text-gray-900">{inv.number}</p>
                        <p className="text-sm text-muted">{company?.name ?? '—'}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-medium">{formatCurrency(inv.total)}</span>
                        <Badge status={inv.status}>{statusLabels[inv.status]}</Badge>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
