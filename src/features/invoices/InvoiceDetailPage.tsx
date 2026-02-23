import { useParams, Link } from 'react-router-dom'
import { PageHeader, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { formatCurrency, formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'

const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  sent: 'Envoyée',
  paid: 'Payée',
  overdue: 'En retard',
}

export function InvoiceDetailPage() {
  const { invoiceId } = useParams<{ invoiceId: string }>()
  const invoice = useAppStore((s) => s.invoices.find((i) => i.id === invoiceId))
  const company = invoice ? useAppStore((s) => s.companies.find((c) => c.id === invoice.companyId)) : null
  const markSent = useAppStore((s) => s.markInvoiceSent)
  const markPaid = useAppStore((s) => s.markInvoicePaid)

  if (!invoice) return <div className="text-muted">Facture introuvable.</div>

  const breadcrumbs = [
    { label: 'Factures', href: '/invoices' },
    { label: invoice.number },
  ]

  return (
    <>
      <PageHeader title={invoice.number} description={company?.name} breadcrumbs={breadcrumbs} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <div className="mb-4 h-48 rounded-xl bg-gray-100 flex items-center justify-center text-muted text-sm">
              Aperçu PDF (placeholder)
            </div>
            <h3 className="font-semibold text-gray-900">Lignes</h3>
            <ul className="mt-3 space-y-2">
              {invoice.lines.map((line, i) => (
                <li key={i} className="flex justify-between text-sm">
                  <span>{line.description}</span>
                  <span>{formatCurrency(line.amount)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 font-semibold">Total : {formatCurrency(invoice.total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-4">
            <p><strong>Statut</strong> : {statusLabels[invoice.status]}</p>
            {invoice.sentAt && <p className="text-sm text-muted">Envoyée le {formatDate(invoice.sentAt)}</p>}
            {invoice.paidAt && <p className="text-sm text-muted">Payée le {formatDate(invoice.paidAt)}</p>}
            {invoice.status === 'draft' && (
              <Button onClick={() => { markSent(invoice.id); toast('success', 'Facture envoyée'); }}>Envoyer</Button>
            )}
            {(invoice.status === 'sent' || invoice.status === 'overdue') && (
              <Button onClick={() => { markPaid(invoice.id); toast('success', 'Paiement enregistré'); }}>Marquer payée</Button>
            )}
            <Link to="/invoices" className="block text-sm text-primary hover:underline">Retour aux factures</Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
