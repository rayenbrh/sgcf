import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { Skeleton } from '@/components/ui/Skeleton'
import { toast } from '@/store/useToastStore'

interface CompanyDoc {
  _id: string
  name: string
  pricingOverride: {
    mode: 'default' | 'fixed' | 'custom'
    fixedMonthlyAmount?: number
    fixedAnnualAmount?: number
  }
}

export function CompanyPricingPage() {
  const { companyId = '' } = useParams()
  const [company, setCompany] = useState<CompanyDoc | null>(null)
  const [mode, setMode] = useState<'default' | 'fixed' | 'custom'>('default')
  const [monthly, setMonthly] = useState('')
  const [annual, setAnnual] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!companyId) {
      return
    }
    setLoading(true)
    void api
      .get<CompanyDoc>(`/companies/${companyId}`)
      .then((res) => {
        if (res.success && res.data) {
          setCompany(res.data)
          setMode(res.data.pricingOverride?.mode ?? 'default')
          setMonthly(res.data.pricingOverride?.fixedMonthlyAmount?.toString() ?? '')
          setAnnual(res.data.pricingOverride?.fixedAnnualAmount?.toString() ?? '')
        }
      })
      .finally(() => setLoading(false))
  }, [companyId])

  const save = async (): Promise<void> => {
    setSaving(true)
    try {
      await api.patch(`/companies/${companyId}/pricing`, {
        mode,
        fixedMonthlyAmount: monthly ? Number(monthly) : undefined,
        fixedAnnualAmount: annual ? Number(annual) : undefined,
      })
      toast('success', 'Tarification enregistrée')
      const res = await api.get<CompanyDoc>(`/companies/${companyId}`)
      if (res.success && res.data) {
        setCompany(res.data)
      }
    } catch {
      toast('error', 'Échec de l’enregistrement')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-4 h-48 w-full max-w-lg" />
      </div>
    )
  }

  if (!company) {
    return <p className="p-4">Introuvable</p>
  }

  return (
    <>
      <PageHeader
        title={`Tarification — ${company.name}`}
        description="Surcharge de prix pour cette société"
        breadcrumbs={[
          { label: 'Société', href: `/companies/${companyId}` },
          { label: 'Tarification' },
        ]}
      />
      <Card className="max-w-lg">
        <CardContent className="space-y-4 pt-6">
          <div>
            <label className="text-sm font-medium text-content-secondary">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
              className="mt-1 w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
            >
              <option value="default">Par défaut (type)</option>
              <option value="fixed">Montants fixes</option>
              <option value="custom">Personnalisé (mensuel)</option>
            </select>
          </div>
          {(mode === 'fixed' || mode === 'custom') && (
            <>
              <div>
                <label className="text-sm font-medium text-content-secondary">Montant mensuel (TND)</label>
                <input
                  value={monthly}
                  onChange={(e) => setMonthly(e.target.value)}
                  type="number"
                  className="mt-1 w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-content-secondary">Montant annuel / bilan (TND)</label>
                <input
                  value={annual}
                  onChange={(e) => setAnnual(e.target.value)}
                  type="number"
                  className="mt-1 w-full rounded-md border border-border-input bg-app-input px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
          <Button onClick={() => void save()} disabled={saving}>
            Enregistrer
          </Button>
        </CardContent>
      </Card>
    </>
  )
}
