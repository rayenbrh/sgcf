import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { CalendarDays } from 'lucide-react'

export function AdminTypesListPage() {
  const companyTypes = useAppStore((s) => s.companyTypes)
  const calendarTemplates = useAppStore((s) => s.calendarTemplates)

  return (
    <>
      <PageHeader
        title="Types de Société & Calendriers"
        description="Gestion des types et calendriers fiscaux"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Types' }]}
        actions={
          <Link to="/admin/types/new" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
            <Plus className="h-4 w-4" />
            Créer type
          </Link>
        }
      />
      <Card>
        <CardContent className="p-0">
          {companyTypes.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={<CalendarDays className="h-12 w-12" />} title="Aucun type" description="Créez un type de société." action={<Link to="/admin/types/new" className="text-primary font-medium hover:underline">Créer un type</Link>} />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {companyTypes.map((t) => {
                const cal = calendarTemplates.find((c) => c.typeId === t.id)
                return (
                  <li key={t.id}>
                    <Link to={`/admin/types/${t.id}`} className="flex items-center justify-between p-5 hover:bg-gray-50">
                      <div>
                        <p className="font-medium text-gray-900">{t.name}</p>
                        <p className="text-sm text-muted">{t.description}</p>
                      </div>
                      <span className="text-sm text-muted">
                        Déclaration: j{cal?.declarationRule.dueDay} — Bilan: {cal?.bilanRule.dueMonth}/{cal?.bilanRule.dueDay}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
