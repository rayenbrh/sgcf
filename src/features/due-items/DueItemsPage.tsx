import { useState } from 'react'
import { PageHeader, Badge, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { useFilteredCompanies } from '@/store/useStore'
import { formatCurrency, formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { Clock } from 'lucide-react'

const statusLabels: Record<string, string> = {
  pending: 'En attente',
  ready_to_invoice: 'Prêt à facturer',
  invoiced: 'Facturé',
  overdue: 'En retard',
}

export function DueItemsPage() {
  const dueItems = useAppStore((s) => s.dueItems)
  const companies = useAppStore((s) => s.companies)
  const markReady = useAppStore((s) => s.markDueItemReady)
  const generateInvoice = useAppStore((s) => s.generateInvoiceFromDueItem)
  const filteredCompanies = useFilteredCompanies()
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [filterCompany, setFilterCompany] = useState<string>('')

  const filtered = dueItems.filter((d) => {
    if (filterStatus && d.status !== filterStatus) return false
    if (filterCompany && d.companyId !== filterCompany) return false
    if (filteredCompanies.length && !filteredCompanies.some((c) => c.id === d.companyId)) return false
    return true
  })

  const handleMarkReady = (id: string) => {
    markReady(id)
    toast('success', 'Marqué prêt à facturer')
  }

  const handleGenerateInvoice = (id: string) => {
    const inv = generateInvoice(id)
    if (inv) toast('success', `Facture ${inv.number} créée`)
  }

  return (
    <>
      <PageHeader title="Échéances" description="Échéances et déclarations" breadcrumbs={[{ label: 'Échéances' }]} />
      <Card>
        <CardContent className="p-4">
          <div className="mb-4 flex flex-wrap gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(statusLabels).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select
              value={filterCompany}
              onChange={(e) => setFilterCompany(e.target.value)}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
            >
              <option value="">Toutes les sociétés</option>
              {filteredCompanies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={<Clock className="h-12 w-12" />} title="Aucune échéance" description="Aucune échéance ne correspond aux filtres." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted">
                    <th className="pb-3 font-medium">Société</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Période</th>
                    <th className="pb-3 font-medium">Échéance</th>
                    <th className="pb-3 font-medium">Montant</th>
                    <th className="pb-3 font-medium">Statut</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => {
                    const company = companies.find((c) => c.id === d.companyId)
                    return (
                      <tr key={d.id} className="border-b border-border">
                        <td className="py-3 font-medium">{company?.name ?? '—'}</td>
                        <td className="py-3">{d.eventType === 'declaration' ? 'Déclaration' : 'Bilan'}</td>
                        <td className="py-3">{d.period}</td>
                        <td className="py-3">{formatDate(d.dueDate)}</td>
                        <td className="py-3">{formatCurrency(d.amount)}</td>
                        <td className="py-3"><Badge status={d.status}>{statusLabels[d.status] ?? d.status}</Badge></td>
                        <td className="py-3">
                          {d.status === 'pending' && <button type="button" onClick={() => handleMarkReady(d.id)} className="text-primary hover:underline mr-2">Prêt à facturer</button>}
                          {d.status === 'ready_to_invoice' && <button type="button" onClick={() => handleGenerateInvoice(d.id)} className="text-primary hover:underline">Générer facture</button>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
