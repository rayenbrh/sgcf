import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader, EmptyState } from '@/components/ui'
import { Building2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { api } from '@/lib/api'
import { clientFullName, mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'

interface ClientDoc {
  _id: string
  firstName: string
  lastName: string
  email: string
}

interface CompanyRow {
  _id: string
  name: string
  typeId: string
}

export function ClientDetailPage() {
  const { clientId = '' } = useParams()
  const [client, setClient] = useState<ClientDoc | null>(null)
  const [companies, setCompanies] = useState<CompanyRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!clientId) {
      return
    }
    setLoading(true)
    void Promise.all([
      api.get<ClientDoc>(`/clients/${clientId}`),
      api.get<CompanyRow[]>(`/companies`, { clientId, limit: 100, page: 1 }),
    ])
      .then(([cRes, coRes]) => {
        if (cRes.success && cRes.data) {
          setClient(cRes.data)
        }
        if (coRes.success && coRes.data) {
          setCompanies(coRes.data)
        }
      })
      .finally(() => setLoading(false))
  }, [clientId])

  if (loading) {
    return (
      <div className="p-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    )
  }

  if (!client) {
    return <p className="p-4 text-content-muted">Client introuvable.</p>
  }

  return (
    <>
      <PageHeader
        title={clientFullName(client)}
        description={client.email}
        breadcrumbs={[{ label: 'Clients', href: '/clients' }, { label: clientFullName(client) }]}
      />
      <Card>
        <CardHeader>
          <CardTitle>Sociétés</CardTitle>
        </CardHeader>
        <CardContent>
          {companies.length === 0 ? (
            <EmptyState
              size="sm"
              icon={Building2}
              title="Aucune société"
              description="Créez une société pour ce client depuis la fiche ou le menu."
            />
          ) : (
            <ul className="divide-y divide-border">
              {companies.map((co) => (
                <li key={mongoId(co._id)} className="py-3">
                  <Link to={`/companies/${mongoId(co._id)}`} className="font-medium text-primary hover:underline">
                    {co.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
