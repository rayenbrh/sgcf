import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { PageHeader, Card, CardContent, Button } from '@/components/ui'
import { ApiErrorMessage } from '@/components/ui/ApiErrorMessage'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { api } from '@/lib/api'
import { formatRelativeTime, mongoId } from '@/lib/formatters'
import { toast } from '@/store/useToastStore'

interface NotifRow {
  _id: string
  title: string
  message: string
  type: string
  isRead: boolean
  createdAt: string
}

export function NotificationsPage() {
  const [rows, setRows] = useState<NotifRow[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    void api
      .get<NotifRow[]>('/notifications', {
        page,
        limit: 25,
        unreadOnly: unreadOnly ? 'true' : undefined,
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
  }, [page, unreadOnly])

  useEffect(() => {
    load()
  }, [load])

  const markAll = async (): Promise<void> => {
    try {
      await api.patch('/notifications/read-all')
      toast('success', 'Notifications marquées comme lues')
      load()
    } catch {
      toast('error', 'Action impossible')
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Historique et filtres"
        breadcrumbs={[{ label: 'Notifications' }]}
        actions={
          <Button variant="outline" onClick={() => void markAll()}>
            Tout marquer comme lu
          </Button>
        }
      />
      <Card>
        <CardContent className="space-y-4 p-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-content-secondary">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setUnreadOnly(e.target.checked)
                setPage(1)
              }}
              className="rounded border-border-input"
            />
            Non lues uniquement
          </label>
          <ApiErrorMessage error={error} onRetry={load} />
          {loading ? (
            <SkeletonTable rows={5} cols={3} />
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-content-muted">
              <Bell className="h-10 w-10 opacity-40" />
              <p className="text-sm">Aucune notification.</p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {rows.map((n) => (
                  <li
                    key={mongoId(n._id)}
                    className={`flex flex-col gap-1 px-4 py-3 ${n.isRead ? 'bg-transparent' : 'bg-primary/5'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm ${n.isRead ? 'text-content-secondary' : 'font-semibold text-content-primary'}`}>
                        {n.title}
                      </p>
                      <span className="shrink-0 text-xs text-content-muted">{formatRelativeTime(n.createdAt)}</span>
                    </div>
                    <p className="text-xs text-content-muted">{n.message}</p>
                    <span className="text-[10px] uppercase tracking-wide text-content-muted">{n.type}</span>
                  </li>
                ))}
              </ul>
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
