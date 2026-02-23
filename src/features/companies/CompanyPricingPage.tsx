import { useParams } from 'react-router-dom'
import { useState } from 'react'
import { PageHeader, Button, Input } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'
import { toast } from '@/store/useToastStore'

type PricingMode = 'FIXE' | 'PAR_PERIODE'

export function CompanyPricingPage() {
  const { companyId } = useParams<{ companyId: string }>()
  const company = useAppStore((s) => s.companies.find((c) => c.id === companyId))
  const type = company ? useAppStore((s) => s.companyTypes.find((t) => t.id === company.typeId)) : null
  const cal = type ? useAppStore((s) => s.calendarTemplates.find((c) => c.typeId === type.id)) : null
  const override = useAppStore((s) => s.pricingOverrides.find((o) => o.companyId === companyId))
  const setPricingOverride = useAppStore((s) => s.setPricingOverride)

  const [mode, setMode] = useState<PricingMode>(override?.mode ?? 'FIXE')
  const [declMonth, setDeclMonth] = useState(override?.fixe?.declarationPerMonth ?? cal?.defaultPricing.declarationPerMonth ?? 0)
  const [bilanYear, setBilanYear] = useState(override?.fixe?.bilanPerYear ?? cal?.defaultPricing.bilanPerYear ?? 0)

  if (!company || !cal) return <div className="text-muted">Société ou calendrier introuvable.</div>

  const defaultDecl = cal.defaultPricing.declarationPerMonth
  const defaultBilan = cal.defaultPricing.bilanPerYear
  const effectiveDecl = override?.fixe?.declarationPerMonth ?? defaultDecl
  const effectiveBilan = override?.fixe?.bilanPerYear ?? defaultBilan

  const handleSave = () => {
    setPricingOverride({
      companyId: companyId!,
      mode,
      fixe: { declarationPerMonth: declMonth, bilanPerYear: bilanYear },
    })
    toast('success', 'Tarification mise à jour')
  }

  const breadcrumbs = [
    { label: 'Clients', href: '/clients' },
    { label: company.name, href: `/companies/${companyId}` },
    { label: 'Tarification' },
  ]

  return (
    <>
      <PageHeader title="Override Tarification" description={company.name} breadcrumbs={breadcrumbs} />
      <Card>
        <CardContent className="p-5 space-y-6">
          <div className="flex gap-4">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'FIXE'} onChange={() => setMode('FIXE')} />
              <span>FIXE</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'PAR_PERIODE'} onChange={() => setMode('PAR_PERIODE')} />
              <span>PAR PÉRIODE</span>
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm font-medium text-muted">Déclaration (défaut type)</p>
              <p className="text-lg font-semibold">{formatCurrency(defaultDecl)} / mois</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted">Bilan (défaut type)</p>
              <p className="text-lg font-semibold">{formatCurrency(defaultBilan)} / an</p>
            </div>
          </div>
          {mode === 'FIXE' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700">Déclaration / mois (override)</label>
                <Input
                  type="number"
                  value={declMonth}
                  onChange={(e) => setDeclMonth(Number(e.target.value))}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Bilan / an (override)</label>
                <Input
                  type="number"
                  value={bilanYear}
                  onChange={(e) => setBilanYear(Number(e.target.value))}
                  className="mt-1"
                />
              </div>
            </div>
          )}
          <div className="border-t pt-4">
            <p className="text-sm font-medium text-muted">Tarification effective</p>
            <p className="mt-1 text-lg font-semibold">Déclaration : {formatCurrency(effectiveDecl)} / mois — Bilan : {formatCurrency(effectiveBilan)} / an</p>
          </div>
          <Button onClick={handleSave}>Enregistrer</Button>
        </CardContent>
      </Card>
    </>
  )
}
