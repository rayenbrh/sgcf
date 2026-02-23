import { Clock, FileText, FolderOpen, Kanban } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useAuthStore } from '@/store/useStore'
import { useAppStore } from '@/store/useStore'
import { formatDate } from '@/lib/utils'

export function EmployeDashboard() {
  const user = useAuthStore((s) => s.user)
  const dueItems = useAppStore((s) => s.dueItems)
  const files = useAppStore((s) => s.files)
  const tasks = useAppStore((s) => s.tasks)
  const myTasks = user ? tasks.filter((t) => t.assigneeId === user.id) : []
  const toProcess = dueItems.filter((d) => d.status === 'ready_to_invoice' || d.status === 'pending').slice(0, 5)
  const toInvoice = dueItems.filter((d) => d.status === 'ready_to_invoice')
  const recentFiles = files.slice(-5).reverse()

  return (
    <>
      <PageHeader
        title="Tableau de bord Employé"
        description="Mes échéances et tâches"
        breadcrumbs={[{ label: 'Dashboard' }]}
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Échéances à traiter" value={toProcess.length} icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Factures à générer" value={toInvoice.length} icon={<FileText className="h-5 w-5" />} />
        <StatCard title="Documents récents" value={recentFiles.length} icon={<FolderOpen className="h-5 w-5" />} />
        <StatCard title="Tâches assignées" value={myTasks.length} icon={<Kanban className="h-5 w-5" />} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Mes échéances à traiter</CardTitle>
            <Link to="/due-items" className="text-sm font-medium text-primary hover:underline">Voir tout</Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {toProcess.map((d) => (
                <li key={d.id} className="flex justify-between text-sm">
                  <span>{d.period} — {d.eventType}</span>
                  <span>{formatDate(d.dueDate)}</span>
                </li>
              ))}
              {toProcess.length === 0 && <li className="text-sm text-muted">Aucune échéance</li>}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tâches Kanban</CardTitle>
            <Link to="/tasks" className="text-sm font-medium text-primary hover:underline">Voir tout</Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {myTasks.slice(0, 5).map((t) => (
                <li key={t.id} className="flex justify-between text-sm">
                  <span>{t.title}</span>
                  <span className="text-muted">{t.status}</span>
                </li>
              ))}
              {myTasks.length === 0 && <li className="text-sm text-muted">Aucune tâche</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
