import { LayoutDashboard, FileText, Users, Sparkles } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/ui'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatDate } from '@/lib/utils'

export function AdminDashboard() {
  const companyTypes = useAppStore((s) => s.companyTypes)
  const users = useAppStore((s) => s.users)
  const files = useAppStore((s) => s.files)
  const aiRuns = useAppStore((s) => s.aiRuns)

  return (
    <>
      <PageHeader
        title="Tableau de bord Admin"
        description="Vue d'ensemble du système"
        breadcrumbs={[{ label: 'Dashboard' }]}
      />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Types de société" value={companyTypes.length} icon={<LayoutDashboard className="h-5 w-5" />} />
        <StatCard title="Utilisateurs" value={users.length} icon={<Users className="h-5 w-5" />} />
        <StatCard title="Documents" value={files.length} icon={<FileText className="h-5 w-5" />} />
        <StatCard title="Générations AI" value={aiRuns.length} icon={<Sparkles className="h-5 w-5" />} />
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Santé du système</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted">Tous les services sont opérationnels.</p>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Actions récentes</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {aiRuns.slice(0, 5).map((r) => (
              <li key={r.id} className="flex justify-between text-sm">
                <span>Génération AI — {r.prompt.slice(0, 40)}...</span>
                <span className="text-muted">{formatDate(r.createdAt)}</span>
              </li>
            ))}
            {aiRuns.length === 0 && <li className="text-sm text-muted">Aucune action récente</li>}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}
