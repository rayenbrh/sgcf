import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, EmptyState } from '@/components/ui'
import { Calendar, FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatCurrency, formatDate } from '@/lib/utils'

interface CompanyDoc {
  _id: string
  name: string
  clientId: string
  typeId: string
  pricingOverride: { mode: string }
}

interface DueRow {
  _id: string
  label: string
  dueDate: string
  amount: number
  status: string
}

interface InvRow {
  _id: string
  invoiceNumber: string
  total: number
  status: string
  issuedAt: string
}

export function CompanyDetailPage() {
  const { companyId = '' } = useParams()
  const [company, setCompany] = useState<CompanyDoc | null>(null)
  const [due, setDue] = useState<DueRow[]>([])
  const [inv, setInv] = useState<InvRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!companyId) {
      return
    }
    setLoading(true)
    void Promise.all([
      api.get<CompanyDoc>(`/companies/${companyId}`),
      api.get<DueRow[]>(`/companies/${companyId}/due-items`, { page: 1, limit: 20 }),
      api.get<InvRow[]>(`/invoices`, { companyId, page: 1, limit: 20 }),
    ])
      .then(([co, d, i]) => {
        if (co.success && co.data) {
          setCompany(co.data)
        }
        if (d.success && d.data) {
          setDue(d.data)
        }
        if (i.success && i.data) {
          setInv(i.data)
        }
      })
      .finally(() => setLoading(false))
  }, [companyId])

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!company) {
    return <p className="p-4 text-content-muted">Société introuvable.</p>
  }

  return (
    <>
      <PageHeader
        title={company.name}
        description={`Tarification : ${company.pricingOverride?.mode ?? '—'}`}
        breadcrumbs={[{ label: 'Clients', href: '/clients' }, { label: company.name }]}
        actions={
          <Link
            to={`/companies/${companyId}/pricing`}
            className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover"
          >
            Tarification
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Échéances</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {due.length === 0 && (
              <EmptyState
                size="sm"
                icon={Calendar}
                title="Aucune échéance"
                description="Les échéances générées pour cette société s’afficheront ici."
              />
            )}
            {due.map((d) => (
              <div key={mongoId(d._id)} className="flex justify-between border-b border-border py-2 text-sm">
                <span>{d.label}</span>
                <span className="text-content-muted">{formatCurrency(d.amount)} · {formatDate(d.dueDate)}</span>
                <StatusBadge variant={d.status === 'overdue' ? 'overdue' : 'pending'}>{d.status}</StatusBadge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Factures</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {inv.length === 0 && (
              <EmptyState
                size="sm"
                icon={FileText}
                title="Aucune facture"
                description="Les factures liées à cette société apparaîtront ici."
              />
            )}
            {inv.map((x) => (
              <Link key={mongoId(x._id)} to={`/invoices/${mongoId(x._id)}`} className="flex justify-between border-b border-border py-2 text-sm hover:bg-app-hover">
                <span>{x.invoiceNumber}</span>
                <span>{formatCurrency(x.total)}</span>
                <StatusBadge variant={x.status === 'paid' ? 'paid' : 'draft'}>{x.status}</StatusBadge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
