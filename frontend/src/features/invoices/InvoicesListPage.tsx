import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader, Badge, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { formatCurrency } from '@/lib/utils'
import { FileText } from 'lucide-react'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBreakpoint } from '@/hooks/useBreakpoint'

const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  sent: 'Envoyée',
  paid: 'Payée',
  cancelled: 'Annulée',
}

interface ApiInvoice {
  _id: string
  invoiceNumber: string
  companyId: string | { _id: string; name?: string }
  total: number
  status: string
  issuedAt?: string
}

export function InvoicesListPage() {
  const { isMobile } = useBreakpoint()
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    void api
      .get<ApiInvoice[]>('/invoices', { page: 1, limit: 100 })
      .then((res) => {
        if (res.success && res.data) {
          setInvoices(res.data)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const companyLabel = (inv: ApiInvoice): string => {
    const c = inv.companyId
    if (c && typeof c === 'object' && 'name' in c && c.name) {
      return String(c.name)
    }
    return '—'
  }

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Facturation" description="Liste des factures" breadcrumbs={[{ label: 'Factures' }]} />
      <Card>
        <CardContent className="p-0">
          {invoices.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={FileText}
                title="Aucune facture"
                description="Les factures générées depuis les échéances apparaîtront ici."
              />
            </div>
          ) : isMobile ? (
            <ul className="divide-y divide-border">
              {invoices.map((inv) => {
                const id = mongoId(inv._id)
                return (
                  <li key={id}>
                    <Link
                      to={`/invoices/${id}`}
                      className="flex flex-col gap-1 p-5 hover:bg-app-hover"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-content-primary">{inv.invoiceNumber}</p>
                        <Badge status={inv.status}>{statusLabels[inv.status] ?? inv.status}</Badge>
                      </div>
                      <p className="text-sm text-content-muted">{companyLabel(inv)}</p>
                      <p className="font-medium text-content-primary">{formatCurrency(inv.total)}</p>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="table-glass overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-app-surface2">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      N°
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Société
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Montant
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Statut
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const id = mongoId(inv._id)
                    return (
                      <tr key={id} className="border-b border-border hover:bg-app-hover">
                        <td className="px-4 py-3">
                          <Link to={`/invoices/${id}`} className="font-medium text-primary hover:underline">
                            {inv.invoiceNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-content-primary">{companyLabel(inv)}</td>
                        <td className="px-4 py-3 text-content-primary">{formatCurrency(inv.total)}</td>
                        <td className="px-4 py-3">
                          <Badge status={inv.status}>{statusLabels[inv.status] ?? inv.status}</Badge>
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
