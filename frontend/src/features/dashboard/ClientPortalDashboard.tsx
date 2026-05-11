import { Link } from 'react-router-dom'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { useApi } from '@/hooks/useApi'
import { AlertTriangle, Clock, TrendingUp } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'

interface DueSummary {
  pending: number
  overdue: number
  ready: number
}

interface InvoiceSummary {
  draft: number
  sent: number
  paid: number
  cancelled: number
  totalRevenue: number
  pendingRevenue: number
  overdueInvoices: number
}

export function ClientPortalDashboard() {
  const due = useApi<DueSummary>(() => api.get<DueSummary>('/due-items/summary'), [])
  const inv = useApi<InvoiceSummary>(() => api.get<InvoiceSummary>('/invoices/summary'), [])

  if (due.loading || inv.loading) {
    return (
      <div className="space-y-6 p-4">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Espace client" description="Vos échéances et factures" breadcrumbs={[{ label: 'Dashboard' }]} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          variant="pendingDue"
          title="Échéances à venir"
          value={due.data?.pending ?? 0}
          icon={Clock}
        />
        <StatCard variant="overdue" title="En retard" value={due.data?.overdue ?? 0} icon={AlertTriangle} />
        <StatCard
          variant="revenue"
          title="En attente"
          value={`${(inv.data?.pendingRevenue ?? 0).toLocaleString('fr-FR')} TND`}
          icon={TrendingUp}
        />
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Liens utiles</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link to="/invoices" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Mes factures
          </Link>
          <Link to="/documents" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Documents
          </Link>
          <Link to="/due-items" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Échéances
          </Link>
        </CardContent>
      </Card>
    </>
  )
}
