import { useCallback, useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { formatCurrency } from '@/lib/utils'
import { api } from '@/lib/api'
import { Skeleton } from '@/components/ui/Skeleton'

interface CompanyTypeDetail {
  _id: string
  name: string
  description?: string
  fiscalCalendar?: {
    declarationType: string
    declarationAmount: number
    balanceType: string
    balanceAmount: number
  }
  isActive: boolean
  companiesCount?: number
}

export function AdminTypeDetailPage() {
  const { typeId } = useParams<{ typeId: string }>()
  const [type, setType] = useState<CompanyTypeDetail | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    if (!typeId) {
      return
    }
    setLoading(true)
    void api
      .get<CompanyTypeDetail>(`/company-types/${typeId}`)
      .then((res) => {
        if (res.success && res.data) {
          setType(res.data)
        } else {
          setType(null)
        }
      })
      .catch(() => setType(null))
      .finally(() => setLoading(false))
  }, [typeId])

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

  if (!type) {
    return <div className="text-content-muted">Type introuvable.</div>
  }

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/types' },
    { label: 'Types' },
    { label: type.name },
  ]

  const fc = type.fiscalCalendar

  return (
    <>
      <PageHeader
        title={type.name}
        description={type.description}
        breadcrumbs={breadcrumbs}
        actions={
          <Link
            to="/admin/types"
            className="inline-flex h-10 min-h-[44px] items-center justify-center rounded-md border border-border bg-app-surface px-4 text-sm font-medium text-content-primary hover:bg-app-hover"
          >
            Retour
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold text-content-primary">Calendrier fiscal</h3>
            {fc ? (
              <ul className="mt-3 space-y-2 text-sm text-content-secondary">
                <li>
                  Déclaration ({fc.declarationType}) : {formatCurrency(fc.declarationAmount)}
                </li>
                <li>
                  Bilan ({fc.balanceType}) : {formatCurrency(fc.balanceAmount)}
                </li>
              </ul>
            ) : (
              <p className="mt-2 text-sm text-content-muted">—</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h3 className="font-semibold text-content-primary">Résumé</h3>
            <ul className="mt-3 space-y-2 text-sm text-content-secondary">
              <li>Statut : {type.isActive ? 'actif' : 'inactif'}</li>
              {type.companiesCount !== undefined ? <li>Sociétés : {type.companiesCount}</li> : null}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
