import { useCallback, useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { PageHeader, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { formatCurrency, formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { api, requestBlob } from '@/lib/api'
import { Skeleton } from '@/components/ui/Skeleton'

const statusLabels: Record<string, string> = {
  draft: 'Brouillon',
  sent: 'Envoyée',
  paid: 'Payée',
  cancelled: 'Annulée',
}

interface InvoiceLine {
  dueItemId?: string
  label: string
  amount: number
}

interface ApiInvoiceDetail {
  _id: string
  invoiceNumber: string
  companyId: { _id: string; name?: string } | string
  clientId?: unknown
  items: InvoiceLine[]
  subtotal: number
  taxRate: number
  taxAmount: number
  total: number
  status: string
  isOverdue?: boolean
  issuedAt?: string
  dueAt?: string
  sentAt?: string | null
  paidAt?: string | null
  notes?: string
}

export function InvoiceDetailPage() {
  const { invoiceId } = useParams<{ invoiceId: string }>()
  const [invoice, setInvoice] = useState<ApiInvoiceDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionBusy, setActionBusy] = useState(false)

  const load = useCallback(() => {
    if (!invoiceId) {
      return
    }
    setLoading(true)
    void api
      .get<ApiInvoiceDetail>(`/invoices/${invoiceId}`)
      .then((res) => {
        if (res.success && res.data) {
          setInvoice(res.data)
        } else {
          setInvoice(null)
        }
      })
      .catch(() => setInvoice(null))
      .finally(() => setLoading(false))
  }, [invoiceId])

  useEffect(() => {
    load()
  }, [load])

  const companyName =
    invoice && typeof invoice.companyId === 'object' && invoice.companyId !== null && 'name' in invoice.companyId
      ? invoice.companyId.name ?? '—'
      : '—'

  const handleSend = async (): Promise<void> => {
    if (!invoiceId) {
      return
    }
    setActionBusy(true)
    try {
      await api.post(`/invoices/${invoiceId}/send`, {})
      toast('success', 'Facture envoyée')
      load()
    } catch {
      toast('error', 'Envoi impossible')
    } finally {
      setActionBusy(false)
    }
  }

  const handlePay = async (): Promise<void> => {
    if (!invoiceId || !invoice) {
      return
    }
    setActionBusy(true)
    try {
      await api.post(`/invoices/${invoiceId}/pay`, {
        amount: invoice.total,
        method: 'bank_transfer',
      })
      toast('success', 'Paiement enregistré')
      load()
    } catch {
      toast('error', 'Enregistrement impossible')
    } finally {
      setActionBusy(false)
    }
  }

  const handlePdf = async (): Promise<void> => {
    if (!invoiceId) {
      return
    }
    try {
      const blob = await requestBlob(`/invoices/${invoiceId}/pdf`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `facture-${invoice?.invoiceNumber ?? invoiceId}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('error', 'Téléchargement PDF indisponible')
    }
  }

  const handlePrint = (): void => {
    window.print()
  }

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!invoice) {
    return <div className="text-content-muted">Facture introuvable.</div>
  }

  const breadcrumbs = [
    { label: 'Factures', href: '/invoices' },
    { label: invoice.invoiceNumber },
  ]

  return (
    <>
      <PageHeader title={invoice.invoiceNumber} description={companyName} breadcrumbs={breadcrumbs} />
      <div className="grid gap-6 print-content lg:grid-cols-3">
        <Card className="no-print lg:col-span-2">
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void handlePdf()}>
                Télécharger PDF
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
                Imprimer
              </Button>
            </div>
            <h3 className="font-semibold text-content-primary">Lignes</h3>
            <ul className="mt-3 space-y-2">
              {invoice.items.map((line, i) => (
                <li key={i} className="flex justify-between text-sm text-content-primary">
                  <span>{line.label}</span>
                  <span>{formatCurrency(line.amount)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-content-secondary">
              Sous-total {formatCurrency(invoice.subtotal)} · TVA {invoice.taxRate}% · {formatCurrency(invoice.taxAmount)}
            </p>
            <p className="mt-2 font-semibold text-content-primary">Total : {formatCurrency(invoice.total)}</p>
            {invoice.notes ? <p className="mt-4 text-sm text-content-secondary">{invoice.notes}</p> : null}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4 p-5">
            <p className="text-content-primary">
              <strong>Statut</strong> : {statusLabels[invoice.status] ?? invoice.status}
            </p>
            {invoice.dueAt ? (
              <p className="text-sm text-content-muted">Échéance {formatDate(invoice.dueAt)}</p>
            ) : null}
            {invoice.sentAt ? <p className="text-sm text-content-muted">Envoyée le {formatDate(invoice.sentAt)}</p> : null}
            {invoice.paidAt ? <p className="text-sm text-content-muted">Payée le {formatDate(invoice.paidAt)}</p> : null}
            {invoice.status === 'draft' ? (
              <Button type="button" disabled={actionBusy} onClick={() => void handleSend()}>
                Envoyer
              </Button>
            ) : null}
            {invoice.status === 'sent' ? (
              <Button type="button" disabled={actionBusy} onClick={() => void handlePay()}>
                Marquer payée
              </Button>
            ) : null}
            <Link to="/invoices" className="block text-sm text-primary hover:underline">
              Retour aux factures
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
