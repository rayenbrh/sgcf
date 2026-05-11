import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { formatDate } from '@/lib/utils'
import { priorityBadgeClass, dueDateBadgeClass, companyBadgeClass, dueDateUrgency } from '@/lib/statusColors'
import { cn } from '@/lib/utils'
import type { ApiTask } from './TasksPage'
import { mongoId } from '@/lib/formatters'

type Col = 'todo' | 'in_progress' | 'done'

const COL_LABELS: Record<Col, string> = {
  todo: 'À faire',
  in_progress: 'En cours',
  done: 'Terminé',
}

const STATUS_PROGRESS: Record<Col, number> = {
  todo: 0,
  in_progress: 40,
  done: 100,
}

function SortableTaskCard({
  task,
  companyLabel,
  onOpen,
}: {
  task: ApiTask
  companyLabel?: string
  onOpen: () => void
}) {
  const id = mongoId(task._id)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const progress = STATUS_PROGRESS[task.status]
  const isOverdue = task.dueDate ? new Date(task.dueDate) < new Date() && task.status !== 'done' : false
  const isUrgent = isOverdue && task.priority === 'high'
  const dueUrgency = task.dueDate ? dueDateUrgency(task.dueDate) : null
  const isDueToday = dueUrgency === 'today'

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation()
        onOpen()
      }}
      className={cn(
        'mb-2 cursor-grab rounded-lg border border-border bg-app-surface p-3 shadow-sm active:cursor-grabbing',
        isDragging && 'z-10 opacity-90 ring-2 ring-primary',
        isOverdue && 'border-l-4 border-l-status-danger',
        isDueToday && !isOverdue && 'border-l-4 border-l-status-warning'
      )}
    >
      <div className="flex flex-wrap gap-1">
        {companyLabel && (
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', companyBadgeClass(id))}>{companyLabel}</span>
        )}
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', priorityBadgeClass(task.priority, isUrgent))}>
          {task.priority}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-medium text-content-primary">{task.title}</p>
      {task.dueDate && (
        <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-xs', dueDateBadgeClass(task.dueDate))}>
          {formatDate(task.dueDate)}
        </span>
      )}
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-app-surface2">
        <div
          className={cn(
            'h-full rounded-full transition-[width]',
            progress === 100 ? 'w-full bg-status-success' : 'bg-primary',
            progress === 0 && 'w-0',
            progress === 40 && 'w-[40%]'
          )}
        />
      </div>
    </div>
  )
}

export function TaskCard({
  task,
  companyName,
  onOpen,
}: {
  task: { id: string; title: string; priority: string; dueDate?: string; status: string; companyId?: string }
  companyName?: string
  onOpen: () => void
}) {
  const isOverdue = task.dueDate ? new Date(task.dueDate) < new Date() && task.status !== 'done' : false
  const isUrgent = isOverdue && task.priority === 'high'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mb-2 w-full rounded-lg border border-border bg-app-surface p-3 text-left shadow-sm"
    >
      {companyName && (
        <span className={cn('rounded-full px-2 py-0.5 text-xs', companyBadgeClass(task.id))}>{companyName}</span>
      )}
      <p className="mt-2 text-sm font-medium text-content-primary">{task.title}</p>
      {task.dueDate && (
        <span className={cn('mt-1 inline-block text-xs', dueDateBadgeClass(task.dueDate))}>{formatDate(task.dueDate)}</span>
      )}
      <span className={cn('mt-1 inline-block text-xs', priorityBadgeClass(task.priority as 'low' | 'medium' | 'high', isUrgent))}>
        {task.priority}
      </span>
    </button>
  )
}

export function KanbanBoard({
  tasksByStatus,
  companyName,
  onOpenTask,
}: {
  tasksByStatus: Record<Col, ApiTask[]>
  companyName: Map<string, string>
  onOpenTask: (id: string) => void
}) {
  const cols: Col[] = ['todo', 'in_progress', 'done']
  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      {cols.map((col) => (
        <KanbanColumn
          key={col}
          col={col}
          tasks={tasksByStatus[col]}
          companyName={companyName}
          onOpenTask={onOpenTask}
        />
      ))}
    </div>
  )
}

function KanbanColumn({
  col,
  tasks,
  companyName,
  onOpenTask,
}: {
  col: Col
  tasks: ApiTask[]
  companyName: Map<string, string>
  onOpenTask: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col })
  const ids = tasks.map((t) => mongoId(t._id))
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[320px] flex-1 flex-col rounded-lg border border-border bg-app-surface2/50 p-3',
        isOver && 'ring-2 ring-primary'
      )}
    >
      <h3 className="mb-3 text-sm font-semibold text-content-primary">{COL_LABELS[col]}</h3>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {tasks.map((t) => (
          <SortableTaskCard
            key={mongoId(t._id)}
            task={t}
            companyLabel={t.companyId ? companyName.get(t.companyId) : undefined}
            onOpen={() => onOpenTask(mongoId(t._id))}
          />
        ))}
      </SortableContext>
    </div>
  )
}

export function sortTasksByUrgency(tasks: ApiTask[]): ApiTask[] {
  return [...tasks].sort((a, b) => {
    const now = new Date()
    const aDue = a.dueDate ? new Date(a.dueDate) : null
    const bDue = b.dueDate ? new Date(b.dueDate) : null
    const aOverdue = Boolean(aDue && aDue < now && a.status !== 'done')
    const bOverdue = Boolean(bDue && bDue < now && b.status !== 'done')
    if (aOverdue && !bOverdue) {
      return -1
    }
    if (!aOverdue && bOverdue) {
      return 1
    }
    const priorityOrder = { high: 0, medium: 1, low: 2 }
    const pA = priorityOrder[a.priority]
    const pB = priorityOrder[b.priority]
    if (pA !== pB) {
      return pA - pB
    }
    if (aDue && bDue) {
      return aDue.getTime() - bDue.getTime()
    }
    if (aDue) {
      return -1
    }
    if (bDue) {
      return 1
    }
    return 0
  })
}
