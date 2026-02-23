import { Building2, Clock, FileText, FolderOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useAuthStore } from '@/store/useStore'
import { useAppStore } from '@/store/useStore'
import { getCompanyIdsForUser } from '@/mock/seed'
import { formatDate, formatCurrency } from '@/lib/utils'

export function ClientDashboard() {
  const user = useAuthStore((s) => s.user)
  const companies = useAppStore((s) => s.companies)
  const invoices = useAppStore((s) => s.invoices)
  const dueItems = useAppStore((s) => s.dueItems)
  const companyIds = user ? getCompanyIdsForUser(user.role, user.id) : []
  const myCompanies = companies.filter((c) => companyIds.includes(c.id))
  const myInvoices = invoices.filter((i) => myCompanies.some((c) => c.id === i.companyId))
  const myDueItems = dueItems.filter((d) => companyIds.includes(d.companyId)).slice(0, 5)

  return (
    <>
      <PageHeader
        title="Tableau de bord Client"
        description="Mes sociétés et documents"
        breadcrumbs={[{ label: 'Dashboard' }]}
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Mes sociétés" value={myCompanies.length} icon={<Building2 className="h-5 w-5" />} />
        <StatCard title="Prochaines échéances" value={myDueItems.length} icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Dernières factures" value={myInvoices.length} icon={<FileText className="h-5 w-5" />} />
        <StatCard title="Documents" value="—" icon={<FolderOpen className="h-5 w-5" />} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Mes sociétés</CardTitle>
            <Link to="/clients" className="text-sm font-medium text-primary hover:underline">Voir tout</Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {myCompanies.map((c) => (
                <li key={c.id}>
                  <Link to={`/companies/${c.id}`} className="text-sm font-medium text-primary hover:underline">
                    {c.name}
                  </Link>
                </li>
              ))}
              {myCompanies.length === 0 && <li className="text-sm text-muted">Aucune société</li>}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Prochaines échéances</CardTitle>
            <Link to="/due-items" className="text-sm font-medium text-primary hover:underline">Voir tout</Link>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {myDueItems.map((d) => (
                <li key={d.id} className="flex justify-between text-sm">
                  <span>{d.period} — {d.eventType}</span>
                  <span>{formatDate(d.dueDate)} — {formatCurrency(d.amount)}</span>
                </li>
              ))}
              {myDueItems.length === 0 && <li className="text-sm text-muted">Aucune échéance</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
