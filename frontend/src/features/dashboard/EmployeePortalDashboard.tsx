import { Link } from 'react-router-dom'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { useApi } from '@/hooks/useApi'
import { AlertTriangle, Clock, FileText } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'

interface DueSummary {
  pending: number
  overdue: number
  ready: number
  invoiced: number
  paid: number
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

export function EmployeePortalDashboard() {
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

  const d = due.data
  const i = inv.data

  return (
    <>
      <PageHeader title="Mon espace" description="Vue employé" breadcrumbs={[{ label: 'Dashboard' }]} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          variant="overdue"
          title="Échéances en retard"
          value={d?.overdue ?? 0}
          icon={AlertTriangle}
        />
        <StatCard variant="pendingDue" title="Prêtes à facturer" value={d?.ready ?? 0} icon={Clock} />
        <StatCard variant="unpaidInvoices" title="Factures en brouillon" value={i?.draft ?? 0} icon={FileText} />
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Accès rapide</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link to="/due-items" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Échéances
          </Link>
          <Link to="/tasks" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Tâches
          </Link>
          <Link to="/documents" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
            Documents
          </Link>
        </CardContent>
      </Card>
    </>
  )
}
