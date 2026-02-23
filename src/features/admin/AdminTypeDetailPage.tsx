import { useParams, Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'

export function AdminTypeDetailPage() {
  const { typeId } = useParams<{ typeId: string }>()
  const type = useAppStore((s) => s.companyTypes.find((t) => t.id === typeId))
  const cal = type ? useAppStore((s) => s.calendarTemplates.find((c) => c.typeId === type.id)) : null

  if (!type) return <div className="text-muted">Type introuvable.</div>

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/types' },
    { label: 'Types' },
    { label: type.name },
  ]

  return (
    <>
      <PageHeader
        title={type.name}
        description={type.description}
        breadcrumbs={breadcrumbs}
        actions={
          <Link to="/admin/types" className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-medium hover:bg-gray-50">
            Retour
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold text-gray-900">Calendrier fiscal</h3>
            {cal && (
              <ul className="mt-3 space-y-2 text-sm">
                <li>Déclaration : jour {cal.declarationRule.dueDay} de chaque mois</li>
                <li>Bilan : {cal.bilanRule.dueMonth}/{cal.bilanRule.dueDay} chaque année</li>
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold text-gray-900">Tarification par défaut</h3>
            {cal && (
              <ul className="mt-3 space-y-2 text-sm">
                <li>Déclaration : {formatCurrency(cal.defaultPricing.declarationPerMonth)} / mois</li>
                <li>Bilan : {formatCurrency(cal.defaultPricing.bilanPerYear)} / an</li>
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
