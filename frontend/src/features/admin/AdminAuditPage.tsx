import { useCallback, useEffect, useState } from 'react'
import { ScrollText } from 'lucide-react'
import { PageHeader, Card, CardContent } from '@/components/ui'
import { ApiErrorMessage } from '@/components/ui/ApiErrorMessage'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { api } from '@/lib/api'
import { formatDateTime, mongoId } from '@/lib/formatters'

interface AuditRow {
  _id: string
  action: string
  resourceType: string
  resourceId?: string
  userEmail?: string
  ip?: string
  createdAt: string
}

export function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionFilter, setActionFilter] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    void api
      .get<AuditRow[]>('/audit', {
        page,
        limit: 30,
        action: actionFilter.trim() || undefined,
      })
      .then((res) => {
        if (res.success && res.data) {
          setRows(res.data)
          if (res.pagination) {
            setTotalPages(res.pagination.totalPages)
          }
        }
      })
      .catch((e: Error) => {
        setError(e.message || 'Erreur')
        setRows([])
      })
      .finally(() => setLoading(false))
  }, [page, actionFilter])

  useEffect(() => {
    load()
  }, [load])

  return (
    <>
      <PageHeader
        title="Journal d'audit"
        description="Traçabilité des actions sensibles"
        breadcrumbs={[{ label: 'Admin' }, { label: 'Audit' }]}
      />
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="audit-action" className="text-xs font-medium text-content-secondary">
                Filtrer par action
              </label>
              <input
                id="audit-action"
                className="mt-1 w-full min-w-[200px] rounded-xl border border-border-input bg-app-input px-3 py-2 text-sm text-content-primary"
                placeholder="ex: user.login"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (setPage(1), load())}
              />
            </div>
            <button
              type="button"
              className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white"
              onClick={() => {
                setPage(1)
                load()
              }}
            >
              Appliquer
            </button>
          </div>
          <ApiErrorMessage error={error} onRetry={load} />
          {loading ? (
            <SkeletonTable rows={6} cols={5} />
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-content-muted">
              <ScrollText className="h-10 w-10 opacity-40" />
              <p className="text-sm">Aucune entrée pour ces critères.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-app-surface2 text-xs uppercase text-content-secondary">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Ressource</th>
                      <th className="px-3 py-2">Utilisateur</th>
                      <th className="px-3 py-2">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={mongoId(r._id)} className="border-t border-border hover:bg-app-hover">
                        <td className="px-3 py-2 whitespace-nowrap text-content-secondary">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-content-primary">{r.action}</td>
                        <td className="px-3 py-2 text-content-secondary">
                          {r.resourceType}
                          {r.resourceId ? ` · ${r.resourceId}` : ''}
                        </td>
                        <td className="px-3 py-2">{r.userEmail ?? '—'}</td>
                        <td className="px-3 py-2 font-mono text-xs">{r.ip ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Précédent
                </button>
                <span className="text-xs text-content-muted">
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Suivant
                </button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
