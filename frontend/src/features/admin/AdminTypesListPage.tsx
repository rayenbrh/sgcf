import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Layers } from 'lucide-react'
import { PageHeader, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { formatCurrency } from '@/lib/utils'
import { Skeleton } from '@/components/ui/Skeleton'

interface CompanyTypeRow {
  _id: string
  name: string
  description?: string
  fiscalCalendar?: {
    declarationAmount: number
    balanceAmount: number
  }
  isActive: boolean
}

export function AdminTypesListPage() {
  const navigate = useNavigate()
  const [companyTypes, setCompanyTypes] = useState<CompanyTypeRow[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    void api
      .get<CompanyTypeRow[]>('/company-types', { page: 1, limit: 100 })
      .then((res) => {
        if (res.success && res.data) {
          setCompanyTypes(res.data)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Types de Société & Calendriers"
        description="Gestion des types et tarification par défaut"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Types' }]}
        actions={
          <Link
            to="/admin/types/new"
            className="inline-flex h-10 min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-light"
          >
            <Plus className="h-4 w-4" />
            Créer type
          </Link>
        }
      />
      <Card>
        <CardContent className="p-0">
          {companyTypes.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Layers}
                title="Aucun type de société"
                description="Créez des types pour configurer les calendriers fiscaux et tarifications."
                action={{
                  label: 'Nouveau type',
                  onClick: () => navigate('/admin/types/new'),
                  icon: Plus,
                }}
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {companyTypes.map((t) => {
                const id = mongoId(t._id)
                const fc = t.fiscalCalendar
                return (
                  <li key={id}>
                    <Link to={`/admin/types/${id}`} className="flex flex-col gap-1 p-5 hover:bg-app-hover sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-medium text-content-primary">{t.name}</p>
                        <p className="text-sm text-content-muted">{t.description ?? ''}</p>
                      </div>
                      <span className="text-sm text-content-secondary">
                        {fc
                          ? `Déclaration: ${formatCurrency(fc.declarationAmount)} — Bilan: ${formatCurrency(fc.balanceAmount)}`
                          : '—'}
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
