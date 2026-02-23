import { Drawer } from '@/components/ui'
import { useAppStore } from '@/store/useStore'
import { useAuthStore } from '@/store/useStore'
import { formatDate } from '@/lib/utils'
import { useState } from 'react'
import { Button, Input } from '@/components/ui'
import { toast } from '@/store/useToastStore'

interface TaskDetailDrawerProps {
  taskId: string | null
  onClose: () => void
}

export function TaskDetailDrawer({ taskId, onClose }: TaskDetailDrawerProps) {
  const task = taskId ? useAppStore((s) => s.tasks.find((t) => t.id === taskId)) : null
  const companies = useAppStore((s) => s.companies)
  const users = useAppStore((s) => s.users)
  const addTaskComment = useAppStore((s) => s.addTaskComment)
  const user = useAuthStore((s) => s.user)
  const [newComment, setNewComment] = useState('')

  if (!task) return null

  const company = task.companyId ? companies.find((c) => c.id === task.companyId) : null
  const assignee = task.assigneeId ? users.find((u) => u.id === task.assigneeId) : null

  const handleAddComment = () => {
    if (!newComment.trim() || !user) return
    addTaskComment(task.id, { userId: user.id, userName: user.name, content: newComment.trim() })
    toast('success', 'Commentaire ajouté')
    setNewComment('')
  }

  return (
    <Drawer open={!!taskId} onClose={onClose} title={task.title} side="right">
      <div className="space-y-4">
        <div>
          <p className="text-sm text-muted">Société</p>
          <p className="font-medium">{company?.name ?? '—'}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Échéance</p>
          <p className="font-medium">{task.dueDate ? formatDate(task.dueDate) : '—'}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Assigné à</p>
          <p className="font-medium">{assignee?.name ?? '—'}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Priorité</p>
          <p className="font-medium">{task.priority}</p>
        </div>
        <hr />
        <div>
          <h4 className="font-semibold text-gray-900">Commentaires</h4>
          <ul className="mt-2 space-y-2">
            {task.comments.map((c) => (
              <li key={c.id} className="rounded-lg bg-gray-50 p-2 text-sm">
                <p className="font-medium">{c.userName}</p>
                <p className="text-muted">{c.content}</p>
                <p className="text-xs text-muted">{formatDate(c.createdAt)}</p>
              </li>
            ))}
          </ul>
          {user && (
            <div className="mt-3 flex gap-2">
              <Input value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Nouveau commentaire" className="flex-1" />
              <Button size="sm" onClick={handleAddComment}>Ajouter</Button>
            </div>
          )}
        </div>
        <p className="text-xs text-muted">Pièce jointe (simulé) : non implémenté</p>
      </div>
    </Drawer>
  )
}
