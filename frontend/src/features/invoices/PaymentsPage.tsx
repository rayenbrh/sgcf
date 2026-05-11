import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CreditCard } from 'lucide-react'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'

interface PopulatedInvoice {
  _id: string
  invoiceNumber: string
  total: number
  status: string
}

interface ApiPayment {
  _id: string
  invoiceId: string | PopulatedInvoice
  amount: number
  paidAt: string
  method: string
}

export function PaymentsPage() {
  const [payments, setPayments] = useState<ApiPayment[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    void api
      .get<ApiPayment[]>('/payments', { page: 1, limit: 100 })
      .then((res) => {
        if (res.success && res.data) {
          setPayments(res.data)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const invoiceNumber = (p: ApiPayment): string => {
    const inv = p.invoiceId
    if (inv && typeof inv === 'object' && 'invoiceNumber' in inv) {
      return inv.invoiceNumber
    }
    return mongoId(inv as string)
  }

  const invoiceLinkId = (p: ApiPayment): string => {
    const inv = p.invoiceId
    if (inv && typeof inv === 'object' && '_id' in inv) {
      return mongoId(inv._id)
    }
    return mongoId(inv as string)
  }

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Paiements"
        description="Historique des paiements"
        breadcrumbs={[{ label: 'Facturation' }, { label: 'Paiements' }]}
      />
      <Card>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={CreditCard}
                title="Aucun paiement"
                description="Les paiements reçus apparaîtront ici une fois enregistrés."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {payments.map((p) => {
                const id = mongoId(p._id)
                return (
                  <li key={id} className="flex items-center justify-between p-5">
                    <div>
                      <p className="font-medium text-content-primary">{formatCurrency(p.amount)}</p>
                      <p className="text-sm text-content-muted">
                        {invoiceNumber(p)} — {formatDate(p.paidAt)} ({p.method})
                      </p>
                    </div>
                    <Link to={`/invoices/${invoiceLinkId(p)}`} className="min-h-[44px] text-sm text-primary hover:underline">
                      Voir facture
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
