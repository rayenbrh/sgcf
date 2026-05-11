import { useCallback, useEffect, useState } from 'react'
import { Drawer } from '@/components/ui'
import { useAuthStore } from '@/store/auth.store'
import { formatDate } from '@/lib/utils'
import { Button, Input } from '@/components/ui'
import { toast } from '@/store/useToastStore'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'

interface TaskDetailDrawerProps {
  taskId: string | null
  onClose: () => void
  onUpdated?: () => void
}

interface PopulatedUser {
  _id: string
  name: string
  email?: string
}

interface TaskComment {
  _id: string
  userId: string | PopulatedUser
  content: string
  createdAt: string
  updatedAt: string
}

interface TaskDetail {
  _id: string
  title: string
  description?: string
  status: string
  priority: string
  dueDate?: string
  companyId?: string | { _id: string; name: string }
  assignedTo?: Array<string | PopulatedUser>
  comments: TaskComment[]
  attachments?: Array<{ _id: string; name: string; mimeType?: string } | string>
}

function commentUserName(c: TaskComment): string {
  const u = c.userId
  if (u && typeof u === 'object' && 'name' in u) {
    return u.name
  }
  return 'Utilisateur'
}

export function TaskDetailDrawer({ taskId, onClose, onUpdated }: TaskDetailDrawerProps) {
  const user = useAuthStore((s) => s.user)
  const [task, setTask] = useState<TaskDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(() => {
    if (!taskId) {
      setTask(null)
      return
    }
    setLoading(true)
    void api
      .get<TaskDetail>(`/tasks/${taskId}`)
      .then((res) => {
        if (res.success && res.data) {
          setTask(res.data)
        }
      })
      .catch(() => {
        toast('error', 'Impossible de charger la tâche')
        setTask(null)
      })
      .finally(() => setLoading(false))
  }, [taskId])

  useEffect(() => {
    load()
  }, [load])

  const companyLabel = (() => {
    if (!task?.companyId) {
      return '—'
    }
    if (typeof task.companyId === 'object' && task.companyId !== null && 'name' in task.companyId) {
      return task.companyId.name
    }
    return '—'
  })()

  const assigneesLabel = (() => {
    if (!task?.assignedTo?.length) {
      return '—'
    }
    return task.assignedTo
      .map((a) => (typeof a === 'object' && a !== null && 'name' in a ? a.name : null))
      .filter(Boolean)
      .join(', ') || '—'
  })()

  const handleAddComment = async (): Promise<void> => {
    if (!newComment.trim() || !user || !taskId) {
      return
    }
    setSubmitting(true)
    try {
      await api.post(`/tasks/${taskId}/comments`, { content: newComment.trim() })
      toast('success', 'Commentaire ajouté')
      setNewComment('')
      load()
      onUpdated?.()
    } catch {
      toast('error', 'Échec de l’envoi')
    } finally {
      setSubmitting(false)
    }
  }

  const open = Boolean(taskId)

  return (
    <Drawer open={open} onClose={onClose} title={task?.title ?? 'Tâche'} side="right">
      {!taskId ? null : loading ? (
        <div className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : !task ? (
        <p className="text-sm text-content-muted">Tâche introuvable.</p>
      ) : (
        <div className="space-y-4">
          {task.description ? (
            <p className="text-sm text-content-secondary">{task.description}</p>
          ) : null}
          <div>
            <p className="text-sm text-content-muted">Société</p>
            <p className="font-medium text-content-primary">{companyLabel}</p>
          </div>
          <div>
            <p className="text-sm text-content-muted">Échéance</p>
            <p className="font-medium text-content-primary">{task.dueDate ? formatDate(task.dueDate) : '—'}</p>
          </div>
          <div>
            <p className="text-sm text-content-muted">Assigné à</p>
            <p className="font-medium text-content-primary">{assigneesLabel}</p>
          </div>
          <div>
            <p className="text-sm text-content-muted">Priorité</p>
            <p className="font-medium text-content-primary">{task.priority}</p>
          </div>
          <hr className="border-border" />
          <div>
            <h4 className="font-semibold text-content-primary">Commentaires</h4>
            <ul className="mt-2 space-y-2">
              {task.comments.map((c) => (
                <li key={mongoId(c._id)} className="rounded-lg bg-app-surface2 p-2 text-sm">
                  <p className="font-medium text-content-primary">{commentUserName(c)}</p>
                  <p className="text-content-secondary">{c.content}</p>
                  <p className="text-xs text-content-muted">{formatDate(c.createdAt)}</p>
                </li>
              ))}
            </ul>
            {user ? (
              <div className="mt-3 flex gap-2">
                <Input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Nouveau commentaire"
                  className="flex-1"
                />
                <Button size="sm" disabled={submitting} onClick={() => void handleAddComment()}>
                  {submitting ? '…' : 'Ajouter'}
                </Button>
              </div>
            ) : null}
          </div>
          {task.attachments && task.attachments.length > 0 ? (
            <div>
              <p className="text-sm text-content-muted">Pièces jointes</p>
              <ul className="mt-1 list-inside list-disc text-sm text-content-primary">
                {task.attachments.map((a) => {
                  const id = typeof a === 'object' && a !== null && '_id' in a ? mongoId(a._id) : String(a)
                  const name = typeof a === 'object' && a !== null && 'name' in a ? a.name : id
                  return (
                    <li key={id}>{name}</li>
                  )
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </Drawer>
  )
}
