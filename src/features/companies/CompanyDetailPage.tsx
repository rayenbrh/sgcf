import { useParams, Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatDate, formatCurrency } from '@/lib/utils'
import { dueDateUrgency } from '@/lib/statusColors'
import { AlertTriangle, Calendar, FolderOpen } from 'lucide-react'

export function CompanyDetailPage() {
  const { companyId } = useParams<{ companyId: string }>()
  const company = useAppStore((s) => s.companies.find((c) => c.id === companyId))
  const client = company ? useAppStore((s) => s.clients.find((c) => c.id === company.clientId)) : null
  const type = company ? useAppStore((s) => s.companyTypes.find((t) => t.id === company.typeId)) : null
  const tasks = useAppStore((s) => s.tasks)
  const dueItems = useAppStore((s) => s.dueItems)
  const invoices = useAppStore((s) => s.invoices)

  if (!company) return <div className="text-slate-500">Société introuvable.</div>

  const now = new Date()
  const overdueTasks = tasks.filter((t) => t.companyId === companyId && t.dueDate && new Date(t.dueDate) < now && t.status !== 'done')
  const dueSoonDeclarations = dueItems.filter((d) => d.companyId === companyId && d.status === 'pending' && d.dueDate && (dueDateUrgency(d.dueDate) === 'overdue' || dueDateUrgency(d.dueDate) === 'today' || dueDateUrgency(d.dueDate) === 'soon'))
  const unpaidInvoices = invoices.filter((i) => i.companyId === companyId && (i.status === 'sent' || i.status === 'overdue'))
  const needsAttention = overdueTasks.length > 0 || dueSoonDeclarations.length > 0 || unpaidInvoices.length > 0

  const breadcrumbs = [
    { label: 'Clients', href: '/clients' },
    { label: client?.name ?? 'Client', href: `/clients/${company.clientId}` },
    { label: company.name },
  ]

  return (
    <>
      <PageHeader
        title={company.name}
        description={client?.name}
        breadcrumbs={breadcrumbs}
        actions={
          <Link
            to={`/companies/${companyId}/pricing`}
            className="inline-flex h-10 items-center justify-center rounded-full border border-primary-200 bg-surface px-4 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-50"
          >
            Tarification
          </Link>
        }
      />
      {needsAttention && (
        <Card className="mb-6 border-amber-200/60 bg-gradient-to-br from-amber-50/80 to-orange-50/50 shadow-card">
          <CardContent className="p-5">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-900">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Ce qui demande votre attention
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {overdueTasks.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tâches en retard</h4>
                  <ul className="space-y-1">
                    {overdueTasks.slice(0, 3).map((t) => (
                      <li key={t.id}>
                        <Link to="/tasks" className="text-sm text-red-700 hover:underline">{t.title} — {t.dueDate && formatDate(t.dueDate)}</Link>
                      </li>
                    ))}
                    {overdueTasks.length > 3 && <li className="text-sm text-slate-500">+{overdueTasks.length - 3} autres</li>}
                  </ul>
                </div>
              )}
              {dueSoonDeclarations.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Déclarations / échéances proches</h4>
                  <ul className="space-y-1">
                    {dueSoonDeclarations.slice(0, 3).map((d) => (
                      <li key={d.id}>
                        <Link to="/due-items" className="text-sm text-amber-700 hover:underline">{d.period} — {formatDate(d.dueDate)}</Link>
                      </li>
                    ))}
                    {dueSoonDeclarations.length > 3 && <li className="text-sm text-slate-500">+{dueSoonDeclarations.length - 3} autres</li>}
                  </ul>
                </div>
              )}
              {unpaidInvoices.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Factures impayées</h4>
                  <ul className="space-y-1">
                    {unpaidInvoices.slice(0, 3).map((i) => (
                      <li key={i.id}>
                        <Link to={`/invoices/${i.id}`} className="text-sm text-amber-700 hover:underline">{i.number} — {formatCurrency(i.total)}</Link>
                      </li>
                    ))}
                    {unpaidInvoices.length > 3 && <li className="text-sm text-slate-500">+{unpaidInvoices.length - 3} autres</li>}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900">
              <Calendar className="h-5 w-5 text-primary-600" />
              Calendrier fiscal
            </h3>
            <p className="mt-1 text-sm text-slate-500">Type : {type?.name ?? '—'}</p>
            <Link to={`/due-items?companyId=${companyId}`} className="mt-3 inline-block text-sm font-medium text-primary-600 hover:underline">
              Voir les échéances
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900">
              <FolderOpen className="h-5 w-5 text-primary-600" />
              Documents
            </h3>
            <p className="mt-1 text-sm text-slate-500">Dossier société</p>
            <Link to={`/documents?companyId=${companyId}`} className="mt-3 inline-block text-sm font-medium text-primary-600 hover:underline">
              Ouvrir le dossier
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
