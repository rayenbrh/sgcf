import { Building2, Clock, AlertCircle, AlertTriangle, FileWarning } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatDate, formatCurrency } from '@/lib/utils'
import { dueDateUrgency } from '@/lib/statusColors'

export function ManagerDashboard() {
  const clients = useAppStore((s) => s.clients)
  const companies = useAppStore((s) => s.companies)
  const dueItems = useAppStore((s) => s.dueItems)
  const invoices = useAppStore((s) => s.invoices)
  const tasks = useAppStore((s) => s.tasks)

  const upcoming = dueItems.filter((d) => d.status === 'pending').slice(0, 5)
  const unpaid = invoices.filter((i) => i.status === 'sent' || i.status === 'overdue')

  const now = new Date()
  const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && t.status !== 'done')
  const dueSoonItems = dueItems.filter((d) => {
    if (d.status !== 'pending' || !d.dueDate) return false
    const u = dueDateUrgency(d.dueDate)
    return u === 'overdue' || u === 'today' || u === 'soon'
  }).slice(0, 8)

  return (
    <>
      <PageHeader
        title="Tableau de bord Manager"
        description="Vue d'ensemble clients et échéances"
        breadcrumbs={[{ label: 'Dashboard' }]}
        actions={
          <>
            <Link to="/clients" className="inline-flex h-9 items-center justify-center rounded-full border border-primary-200 bg-surface px-4 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-50 hover:shadow-soft">
              Créer client
            </Link>
            <Link to="/clients" className="inline-flex h-9 items-center justify-center rounded-full bg-gradient-to-r from-primary-500 to-primary-700 px-4 text-sm font-medium text-white shadow-soft transition-all duration-200 hover:shadow-glow active:scale-[0.98]">
              Créer société
            </Link>
          </>
        }
      />
      {/* Focus panel — visually dominant */}
      {(overdueTasks.length > 0 || dueSoonItems.length > 0 || unpaid.length > 0) && (
        <Card className="border-2 border-amber-200/70 dark:border-amber-700/50 bg-gradient-to-br from-amber-50/90 via-orange-50/50 to-orange-50/70 dark:from-amber-950/40 dark:via-slate-800 dark:to-orange-950/30 shadow-card dark:shadow-dark-soft">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg text-slate-900 dark:text-slate-100">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/60">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </span>
              Ce qui demande votre attention
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid gap-6 sm:grid-cols-3">
              {overdueTasks.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4" /> Tâches en retard ({overdueTasks.length})
                  </h4>
                  <ul className="space-y-2">
                    {overdueTasks.slice(0, 3).map((t) => (
                      <li key={t.id}>
                        <Link to="/tasks" className="block rounded-xl bg-white/80 dark:bg-slate-700/50 px-3 py-2 text-sm transition-colors hover:bg-amber-100/50 dark:hover:bg-amber-900/30">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{t.title}</span>
                          <span className="ml-2 text-slate-500 dark:text-slate-400">— {t.dueDate && formatDate(t.dueDate)}</span>
                        </Link>
                      </li>
                    ))}
                    {overdueTasks.length > 3 && (
                      <li>
                        <Link to="/tasks" className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline">+{overdueTasks.length - 3} autres</Link>
                      </li>
                    )}
                  </ul>
                </div>
              )}
              {dueSoonItems.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                    <Clock className="h-4 w-4" /> Échéances proches ({dueSoonItems.length})
                  </h4>
                  <ul className="space-y-2">
                    {dueSoonItems.slice(0, 3).map((d) => (
                      <li key={d.id}>
                        <Link to="/due-items" className="block rounded-xl bg-white/80 dark:bg-slate-700/50 px-3 py-2 text-sm transition-colors hover:bg-amber-100/50 dark:hover:bg-amber-900/30">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{d.period}</span>
                          <span className="text-slate-500 dark:text-slate-400"> — {formatDate(d.dueDate)} · {formatCurrency(d.amount)}</span>
                        </Link>
                      </li>
                    ))}
                    {dueSoonItems.length > 3 && (
                      <li>
                        <Link to="/due-items" className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline">+{dueSoonItems.length - 3} autres</Link>
                      </li>
                    )}
                  </ul>
                </div>
              )}
              {unpaid.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                    <FileWarning className="h-4 w-4" /> Factures impayées ({unpaid.length})
                  </h4>
                  <ul className="space-y-2">
                    {unpaid.slice(0, 3).map((i) => (
                      <li key={i.id}>
                        <Link to={`/invoices/${i.id}`} className="block rounded-xl bg-white/80 dark:bg-slate-700/50 px-3 py-2 text-sm transition-colors hover:bg-amber-100/50 dark:hover:bg-amber-900/30">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{i.number}</span>
                          <span className="text-slate-500 dark:text-slate-400"> — {formatCurrency(i.total)}</span>
                        </Link>
                      </li>
                    ))}
                    {unpaid.length > 3 && (
                      <li>
                        <Link to="/invoices" className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline">+{unpaid.length - 3} autres</Link>
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Clients" value={clients.length} icon={<Building2 className="h-5 w-5" />} variant="blue" />
        <StatCard title="Sociétés" value={companies.length} icon={<Building2 className="h-5 w-5" />} variant="violet" />
        <StatCard title="Échéances à venir" value={dueItems.filter((d) => d.status === 'pending').length} icon={<Clock className="h-5 w-5" />} variant="teal" />
        <StatCard title="Factures impayées" value={unpaid.length} icon={<AlertCircle className="h-5 w-5" />} variant="rose" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Prochaines échéances</CardTitle>
            <Link to="/due-items" className="text-sm font-medium text-primary-600 hover:underline">Voir tout</Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {upcoming.map((d) => (
                <li key={d.id} className="flex justify-between rounded-xl px-3 py-2 text-sm transition-colors hover:bg-primary-50/50">
                  <span>{d.period} — {d.eventType}</span>
                  <span>{formatDate(d.dueDate)} — {formatCurrency(d.amount)}</span>
                </li>
              ))}
              {upcoming.length === 0 && <li className="text-sm text-slate-500">Aucune échéance</li>}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actions rapides</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link to="/clients" className="inline-flex h-9 items-center justify-center rounded-full border border-primary-200 bg-surface px-4 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-50">
              Créer client
            </Link>
            <Link to="/clients" className="inline-flex h-9 items-center justify-center rounded-full border border-primary-200 bg-surface px-4 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-50">
              Créer société
            </Link>
            <Link to="/due-items" className="inline-flex h-9 items-center justify-center rounded-full border border-primary-200 bg-surface px-4 text-sm font-medium text-primary-700 transition-all duration-200 hover:bg-primary-50">
              Override tarification
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
