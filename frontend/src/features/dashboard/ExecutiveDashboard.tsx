import { Link } from 'react-router-dom'
import {
  RefreshCw,
  Users,
  Building2,
  Clock,
  AlertTriangle,
  TrendingUp,
  FileText,
} from 'lucide-react'
import { PageHeader, StatCard, EmptyState } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatCurrency } from '@/lib/utils'

interface DashboardData {
  clients: { total: number; active: number; newThisMonth: number }
  companies: { total: number; active: number; byType: Array<{ typeId: string; typeName: string; count: number }> }
  dueItems: {
    pending: number
    overdue: number
    ready: number
    invoiced: number
    paid: number
    totalOverdueAmount: number
    totalReadyAmount: number
  }
  invoices: {
    draft: number
    sent: number
    paid: number
    cancelled: number
    totalRevenue: number
    revenueThisMonth: number
    overdueInvoices: number
    averageInvoiceValue: number
  }
  tasks: { todo: number; inProgress: number; done: number; overdue: number }
  recentActivity: Array<{
    action: string
    userEmail: string
    resourceType: string
    resourceId: string
    createdAt: string
  }>
}

export function ExecutiveDashboard() {
  const { data, loading, error, refetch } = useApi<DashboardData>(() => api.get<DashboardData>('/dashboard'), [])

  if (loading) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <PageHeader title="Tableau de bord" description={error || 'Données indisponibles'} breadcrumbs={[{ label: 'Dashboard' }]} />
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Réessayer
        </Button>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description="Vue d’ensemble"
        breadcrumbs={[{ label: 'Dashboard' }]}
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          variant="clients"
          title="Clients actifs"
          value={data.clients.active}
          icon={Users}
        />
        <StatCard
          variant="companies"
          title="Sociétés actives"
          value={data.companies.active}
          icon={Building2}
        />
        <StatCard
          variant="pendingDue"
          title="Échéances en attente"
          value={data.dueItems.pending}
          icon={Clock}
        />
        <StatCard
          variant="overdue"
          title="En retard"
          value={data.dueItems.overdue}
          icon={AlertTriangle}
        />
        <StatCard
          variant="revenue"
          title="Chiffre d’affaires (total)"
          value={formatCurrency(data.invoices.totalRevenue)}
          icon={TrendingUp}
        />
        <StatCard
          variant="unpaidInvoices"
          title="Factures en souffrance"
          value={data.invoices.overdueInvoices}
          icon={FileText}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Activité récente</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {data.recentActivity.slice(0, 8).map((a, i) => (
                <li key={`${a.resourceId}-${i}`} className="flex justify-between text-sm text-content-secondary">
                  <span className="truncate pr-2">
                    {a.action} — {a.userEmail}
                  </span>
                  <span className="shrink-0 text-content-muted">{new Date(a.createdAt).toLocaleString('fr-FR')}</span>
                </li>
              ))}
              {data.recentActivity.length === 0 && (
                <li className="list-none py-4">
                  <EmptyState
                    size="sm"
                    title="Aucune activité récente"
                    description="Les actions du cabinet apparaîtront ici."
                  />
                </li>
              )}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Raccourcis</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link to="/clients" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
              Clients
            </Link>
            <Link to="/due-items" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
              Échéances
            </Link>
            <Link to="/invoices" className="rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-app-hover">
              Factures
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
