import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '@/types'
import { formatDate } from '@/lib/utils'
import { useAppStore } from '@/store/useStore'
import { priorityBadgeClass, dueDateBadgeClass, companyBadgeClass, dueDateUrgency } from '@/lib/statusColors'
import { User } from 'lucide-react'
import { cn } from '@/lib/utils'

const STATUS_PROGRESS: Record<Task['status'], number> = {
  todo: 0,
  in_progress: 40,
  in_review: 75,
  done: 100,
}

interface KanbanCardProps {
  task: Task
  onTaskClick: (id: string) => void
}

export function KanbanCard({ task, onTaskClick }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  const companies = useAppStore((s) => s.companies)
  const users = useAppStore((s) => s.users)
  const company = task.companyId ? companies.find((c) => c.id === task.companyId) : null
  const assignee = task.assigneeId ? users.find((u) => u.id === task.assigneeId) : null
  const progress = STATUS_PROGRESS[task.status]
  const isOverdue = task.dueDate ? new Date(task.dueDate) < new Date() && task.status !== 'done' : false
  const isUrgent = isOverdue && task.priority === 'high'
  const dueUrgency = task.dueDate ? dueDateUrgency(task.dueDate) : null
  const isDueToday = dueUrgency === 'today'

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => { e.stopPropagation(); onTaskClick(task.id); }}
      className={cn(
        'cursor-grab rounded-xl2 border bg-surface dark:bg-slate-800/80 p-4 shadow-card transition-all duration-200 active:cursor-grabbing hover:shadow-card-hover hover:-translate-y-0.5 dark:shadow-dark-soft',
        isOverdue && 'border-l-4 border-l-red-500 dark:border-l-rose-500 shadow-glow-red dark:shadow-glow-red',
        isDueToday && !isOverdue && 'border-l-4 border-l-orange-400 dark:border-l-amber-500',
        !isOverdue && !isDueToday && 'border-slate-200/60 dark:border-slate-600/60',
        isDragging && 'z-50 shadow-glow dark:shadow-glow ring-2 ring-primary-500/40 opacity-95'
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {company && (
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', companyBadgeClass(company.id))}>
            {company.name}
          </span>
        )}
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', priorityBadgeClass(task.priority, isUrgent))}>
          {task.priority === 'high' ? 'Priorité haute' : task.priority === 'medium' ? 'Moyenne' : 'Basse'}
        </span>
      </div>
      <p className="mt-2 font-medium text-slate-900 dark:text-slate-100 line-clamp-2">{task.title}</p>
      {task.dueDate && (
        <span className={cn('mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium', dueDateBadgeClass(task.dueDate))}>
          {formatDate(task.dueDate)}
        </span>
      )}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-200',
            progress === 100 ? 'bg-gradient-to-r from-emerald-400 to-lime-500' : 'bg-gradient-to-r from-primary-500 to-primary-600 dark:from-primary-400 dark:to-primary-500'
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
      {assignee && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/50 text-primary-600 dark:text-primary-400">
            <User className="h-3 w-3" />
          </span>
          <span>{assignee.name}</span>
        </div>
      )}
    </div>
  )
}

interface KanbanBoardProps {
  tasks: Task[]
  onTaskClick: (id: string) => void
}

export function KanbanBoard({ tasks, onTaskClick }: KanbanBoardProps) {
  return (
    <div className="space-y-3">
      {tasks.map((task) => (
        <KanbanCard key={task.id} task={task} onTaskClick={onTaskClick} />
      ))}
    </div>
  )
}

/** Presentational task card for company view (no drag) */
export function TaskCard({ task, onTaskClick }: KanbanCardProps) {
  const companies = useAppStore((s) => s.companies)
  const users = useAppStore((s) => s.users)
  const company = task.companyId ? companies.find((c) => c.id === task.companyId) : null
  const assignee = task.assigneeId ? users.find((u) => u.id === task.assigneeId) : null
  const progress = STATUS_PROGRESS[task.status]
  const isOverdue = task.dueDate ? new Date(task.dueDate) < new Date() && task.status !== 'done' : false
  const isUrgent = isOverdue && task.priority === 'high'
  const dueUrgency = task.dueDate ? dueDateUrgency(task.dueDate) : null
  const isDueToday = dueUrgency === 'today'

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onTaskClick(task.id)}
      onKeyDown={(e) => e.key === 'Enter' && onTaskClick(task.id)}
      className={cn(
        'rounded-xl2 border bg-surface dark:bg-slate-800/80 p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover cursor-pointer dark:shadow-dark-soft',
        isOverdue && 'border-l-4 border-l-red-500 dark:border-l-rose-500 shadow-glow-red',
        isDueToday && !isOverdue && 'border-l-4 border-l-orange-400 dark:border-l-amber-500',
        !isOverdue && !isDueToday && 'border-slate-200/60 dark:border-slate-600/60'
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {company && (
          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', companyBadgeClass(company.id))}>
            {company.name}
          </span>
        )}
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', priorityBadgeClass(task.priority, isUrgent))}>
          {task.priority === 'high' ? 'Priorité haute' : task.priority === 'medium' ? 'Moyenne' : 'Basse'}
        </span>
      </div>
      <p className="mt-2 font-medium text-slate-900 dark:text-slate-100 line-clamp-2">{task.title}</p>
      {task.dueDate && (
        <span className={cn('mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium', dueDateBadgeClass(task.dueDate))}>
          {formatDate(task.dueDate)}
        </span>
      )}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-200',
            progress === 100 ? 'bg-gradient-to-r from-emerald-400 to-lime-500' : 'bg-gradient-to-r from-primary-500 to-primary-600 dark:from-primary-400 dark:to-primary-500'
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
      {assignee && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/50 text-primary-600 dark:text-primary-400">
            <User className="h-3 w-3" />
          </span>
          <span>{assignee.name}</span>
        </div>
      )}
    </div>
  )
}

/** Sort tasks: overdue first, then high priority, then closest due date */
export function sortTasksByUrgency(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const now = new Date()
    const aDue = a.dueDate ? new Date(a.dueDate) : null
    const bDue = b.dueDate ? new Date(b.dueDate) : null
    const aOverdue = aDue && aDue < now && a.status !== 'done'
    const bOverdue = bDue && bDue < now && b.status !== 'done'
    if (aOverdue && !bOverdue) return -1
    if (!aOverdue && bOverdue) return 1
    const priorityOrder = { high: 0, medium: 1, low: 2 }
    const pA = priorityOrder[a.priority]
    const pB = priorityOrder[b.priority]
    if (pA !== pB) return pA - pB
    if (aDue && bDue) return aDue.getTime() - bDue.getTime()
    if (aDue) return -1
    if (bDue) return 1
    return 0
  })
}
