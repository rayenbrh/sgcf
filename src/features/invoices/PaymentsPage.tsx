import { Link } from 'react-router-dom'
import { PageHeader, EmptyState } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatCurrency, formatDate } from '@/lib/utils'
import { CreditCard } from 'lucide-react'

export function PaymentsPage() {
  const payments = useAppStore((s) => s.payments)
  const invoices = useAppStore((s) => s.invoices)

  return (
    <>
      <PageHeader title="Paiements" description="Historique des paiements" breadcrumbs={[{ label: 'Facturation' }, { label: 'Paiements' }]} />
      <Card>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={<CreditCard className="h-12 w-12" />} title="Aucun paiement" description="Aucun paiement enregistré." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {payments.map((p) => {
                const inv = invoices.find((i) => i.id === p.invoiceId)
                return (
                  <li key={p.id} className="flex items-center justify-between p-5">
                    <div>
                      <p className="font-medium">{formatCurrency(p.amount)}</p>
                      <p className="text-sm text-muted">{inv?.number ?? p.invoiceId} — {formatDate(p.paidAt)}</p>
                    </div>
                    <Link to={`/invoices/${p.invoiceId}`} className="text-sm text-primary hover:underline">Voir facture</Link>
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
