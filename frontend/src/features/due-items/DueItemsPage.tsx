import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Badge, EmptyState, Button } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { formatCurrency, formatDate } from '@/lib/utils'
import { toast } from '@/store/useToastStore'
import { Calendar, Plus } from 'lucide-react'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBreakpoint } from '@/hooks/useBreakpoint'
import { cn } from '@/lib/utils'

const statusLabels: Record<string, string> = {
  pending: 'En attente',
  ready: 'Prêt à facturer',
  invoiced: 'Facturé',
  paid: 'Payé',
  overdue: 'En retard',
}

interface ApiDueItem {
  _id: string
  companyId: string | { _id: string; name?: string }
  type: 'declaration' | 'balance'
  label: string
  dueDate: string
  amount: number
  status: string
  year: number
  month: number | null
}

interface CompanyMini {
  _id: string
  name: string
}

export function DueItemsPage() {
  const navigate = useNavigate()
  const { isMobile } = useBreakpoint()
  const [dueItems, setDueItems] = useState<ApiDueItem[]>([])
  const [companies, setCompanies] = useState<CompanyMini[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const pageSize = 100
  const [filterStatus, setFilterStatus] = useState('')
  const [filterCompany, setFilterCompany] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busyId, setBusyId] = useState<string | null>(null)

  const companyName = useMemo(() => {
    const m = new Map<string, string>()
    companies.forEach((c) => m.set(mongoId(c._id), c.name))
    return m
  }, [companies])

  const load = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    const params: Record<string, string | number | undefined> = {
      page,
      limit: pageSize,
    }
    if (filterStatus) {
      params.status = filterStatus
    }
    if (filterCompany) {
      params.companyId = filterCompany
    }
    void Promise.all([
      api.get<ApiDueItem[]>('/due-items', params),
      api.get<CompanyMini[]>('/companies', { page: 1, limit: 100 }),
    ])
      .then(([dRes, cRes]) => {
        if (dRes.success && Array.isArray(dRes.data)) {
          setDueItems(dRes.data)
          if (dRes.pagination) {
            setTotal(dRes.pagination.total)
            setTotalPages(dRes.pagination.totalPages)
          }
        } else {
          setDueItems([])
          setLoadError(dRes.message ?? 'Impossible de charger les échéances')
        }
        if (cRes.success && Array.isArray(cRes.data)) {
          setCompanies(cRes.data)
        }
      })
      .catch((e: unknown) => {
        setDueItems([])
        setLoadError(e instanceof Error ? e.message : 'Impossible de charger les échéances')
      })
      .finally(() => setLoading(false))
  }, [filterStatus, filterCompany, page])

  useEffect(() => {
    setPage(1)
  }, [filterStatus, filterCompany])

  useEffect(() => {
    load()
  }, [load])

  const resolveCompany = (d: ApiDueItem): string => {
    const cid =
      typeof d.companyId === 'object' && d.companyId !== null && '_id' in d.companyId
        ? mongoId(d.companyId._id)
        : mongoId(d.companyId)
    return companyName.get(cid) ?? (typeof d.companyId === 'object' && d.companyId && 'name' in d.companyId ? String(d.companyId.name) : '—')
  }

  const handleMarkReady = async (id: string): Promise<void> => {
    setBusyId(id)
    try {
      await api.patch(`/due-items/${id}/ready`, {})
      toast('success', 'Marqué prêt à facturer')
      load()
    } catch {
      toast('error', 'Action impossible')
    } finally {
      setBusyId(null)
    }
  }

  const handleGenerateInvoice = async (id: string): Promise<void> => {
    setBusyId(id)
    try {
      await api.post('/invoices', { dueItemIds: [id] })
      toast('success', 'Facture créée')
      load()
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'Création impossible')
    } finally {
      setBusyId(null)
    }
  }

  const toggleSelect = (id: string): void => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const bulkReady = async (): Promise<void> => {
    if (selected.size === 0) {
      return
    }
    try {
      await api.post('/due-items/bulk-ready', { ids: [...selected] })
      toast('success', 'Éléments mis à jour')
      setSelected(new Set())
      load()
    } catch {
      toast('error', 'Action groupée impossible')
    }
  }

  if (loading && dueItems.length === 0) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Échéances" description="Échéances et déclarations" breadcrumbs={[{ label: 'Échéances' }]} />
      <Card>
        <CardContent className="p-4">
          <div className="mb-4 flex flex-wrap gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(statusLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={filterCompany}
              onChange={(e) => setFilterCompany(e.target.value)}
              className="rounded-md border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
            >
              <option value="">Toutes les sociétés</option>
              {companies.map((c) => (
                <option key={mongoId(c._id)} value={mongoId(c._id)}>
                  {c.name}
                </option>
              ))}
            </select>
            {!isMobile && selected.size > 0 ? (
              <Button type="button" size="sm" className="min-h-[44px]" onClick={() => void bulkReady()}>
                Marquer prêt ({selected.size})
              </Button>
            ) : null}
          </div>
          {loadError ? (
            <p className="mb-4 rounded-md border border-status-danger bg-status-dangerBg px-3 py-2 text-sm text-status-danger" role="alert">
              {loadError}
            </p>
          ) : null}
          {!loadError && total > 0 ? (
            <p className="mb-3 text-sm text-content-muted">
              {total} échéance{total > 1 ? 's' : ''} au total
              {totalPages > 1 ? ` · page ${page} / ${totalPages}` : ''}
            </p>
          ) : null}
          {dueItems.length === 0 && !loadError ? (
            <EmptyState
              icon={Calendar}
              title="Aucune échéance trouvée"
              description="Les échéances fiscales de vos sociétés s'afficheront ici."
              action={{
                label: 'Voir les clients',
                onClick: () => navigate('/clients'),
                icon: Plus,
              }}
            />
          ) : isMobile ? (
            <ul className="space-y-3">
              {dueItems.map((d) => {
                const id = mongoId(d._id)
                return (
                  <li
                    key={id}
                    className="rounded-lg border border-border bg-app-surface p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-content-primary">{resolveCompany(d)}</p>
                        <p className="text-sm text-content-secondary">
                          {d.type === 'declaration' ? 'Déclaration' : 'Bilan'} · {d.label}
                        </p>
                        <p className="mt-2 text-2xl font-bold text-content-primary">{formatCurrency(d.amount)}</p>
                        <p className="text-xs text-content-muted">{formatDate(d.dueDate)}</p>
                      </div>
                      <Badge status={d.status}>{statusLabels[d.status] ?? d.status}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(d.status === 'pending' || d.status === 'overdue') ? (
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-[44px]"
                          disabled={busyId === id}
                          onClick={() => void handleMarkReady(id)}
                        >
                          Prêt à facturer
                        </Button>
                      ) : null}
                      {d.status === 'ready' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-[44px]"
                          disabled={busyId === id}
                          onClick={() => void handleGenerateInvoice(id)}
                        >
                          Générer facture
                        </Button>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-app-surface shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-app-surface2">
                    <th className="w-10 px-4 py-3">
                      <span className="sr-only">Sélection</span>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Société
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Libellé
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Échéance
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Montant
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Statut
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-content-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dueItems.map((d) => {
                    const id = mongoId(d._id)
                    const canSelect = d.status === 'pending' || d.status === 'overdue'
                    return (
                      <tr key={id} className="border-b border-border last:border-0 hover:bg-app-hover">
                        <td className="px-4 py-3">
                          {canSelect ? (
                            <input
                              type="checkbox"
                              checked={selected.has(id)}
                              onChange={() => toggleSelect(id)}
                              className="h-4 w-4 rounded border-border-input"
                            />
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-medium text-content-primary">{resolveCompany(d)}</td>
                        <td className="px-4 py-3 text-content-primary">
                          {d.type === 'declaration' ? 'Déclaration' : 'Bilan'}
                        </td>
                        <td className="px-4 py-3 text-content-primary">{d.label}</td>
                        <td className="px-4 py-3 text-content-primary">{formatDate(d.dueDate)}</td>
                        <td className="px-4 py-3 text-content-primary">{formatCurrency(d.amount)}</td>
                        <td className="px-4 py-3">
                          <Badge status={d.status}>{statusLabels[d.status] ?? d.status}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          {(d.status === 'pending' || d.status === 'overdue') ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkReady(id)}
                              disabled={busyId === id}
                              className={cn(
                                'min-h-[44px] text-sm font-medium text-primary hover:underline disabled:opacity-50',
                              )}
                            >
                              Prêt à facturer
                            </button>
                          ) : null}
                          {d.status === 'ready' ? (
                            <button
                              type="button"
                              onClick={() => void handleGenerateInvoice(id)}
                              disabled={busyId === id}
                              className="min-h-[44px] text-sm font-medium text-primary hover:underline disabled:opacity-50"
                            >
                              Générer facture
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!loadError && totalPages > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Précédent
              </Button>
              <span className="text-sm text-content-muted">
                Page {page} / {totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Suivant
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </>
  )
}
