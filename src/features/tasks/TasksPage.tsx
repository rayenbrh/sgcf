import { useState, useMemo } from 'react'
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useDroppable } from '@dnd-kit/core'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { toast } from '@/store/useToastStore'
import { KanbanBoard, sortTasksByUrgency, TaskCard } from './KanbanBoard'
import { TaskDetailDrawer } from './TaskDetailDrawer'
import { kanbanColumnTint, dueDateUrgency } from '@/lib/statusColors'
import { LayoutGrid, Building2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const COLS = ['todo', 'in_progress', 'in_review', 'done'] as const
const COL_LABELS: Record<typeof COLS[number], string> = {
  todo: 'À faire',
  in_progress: 'En cours',
  in_review: 'En revue',
  done: 'Terminé',
}

const COL_BG: Record<typeof COLS[number], string> = {
  todo: kanbanColumnTint.todo,
  in_progress: kanbanColumnTint.in_progress,
  in_review: kanbanColumnTint.in_review,
  done: kanbanColumnTint.done,
}

function DroppableColumn({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  const isCol = COLS.includes(id as typeof COLS[number])
  const colBg = isCol ? COL_BG[id as typeof COLS[number]] : ''
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'min-h-[280px] rounded-xl2 transition-all duration-200',
        colBg,
        isOver && 'ring-2 ring-primary-400 dark:ring-primary-500 ring-offset-2 dark:ring-offset-slate-800'
      )}
    >
      {children}
    </div>
  )
}

type ViewMode = 'status' | 'company'
type PriorityFilter = 'all' | 'low' | 'medium' | 'high'
type DeadlineFilter = 'all' | 'overdue' | 'today' | 'soon'

export function TasksPage() {
  const tasks = useAppStore((s) => s.tasks)
  const companies = useAppStore((s) => s.companies)
  const moveTask = useAppStore((s) => s.moveTask)
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('status')
  const [filterPriority, setFilterPriority] = useState<PriorityFilter>('all')
  const [filterDeadline, setFilterDeadline] = useState<DeadlineFilter>('all')

  const filteredTasks = useMemo(() => {
    let list = tasks
    if (filterPriority !== 'all') list = list.filter((t) => t.priority === filterPriority)
    if (filterDeadline !== 'all') {
      list = list.filter((t) => {
        if (!t.dueDate) return false
        const u = dueDateUrgency(t.dueDate)
        return u === filterDeadline
      })
    }
    return list
  }, [tasks, filterPriority, filterDeadline])

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return
    const taskId = String(active.id)
    let status: typeof COLS[number] | null = null
    if (COLS.includes(String(over.id) as typeof COLS[number])) {
      status = String(over.id) as typeof COLS[number]
    } else {
      const overTask = tasks.find((t) => t.id === over.id)
      if (overTask) status = overTask.status
    }
    if (status) {
      moveTask(taskId, status)
      toast('success', 'Tâche déplacée')
    }
  }

  const tasksByStatus = useMemo(() => {
    const out: Record<typeof COLS[number], typeof tasks> = { todo: [], in_progress: [], in_review: [], done: [] }
    filteredTasks.forEach((t) => {
      out[t.status].push(t)
    })
    COLS.forEach((col) => {
      out[col] = sortTasksByUrgency(out[col])
    })
    return out
  }, [filteredTasks])

  const tasksByCompany = useMemo(() => {
    const withCompany = filteredTasks.filter((t) => t.companyId)
    const byCompany = new Map<string, typeof tasks>()
    withCompany.forEach((t) => {
      const cid = t.companyId!
      if (!byCompany.has(cid)) byCompany.set(cid, [])
      byCompany.get(cid)!.push(t)
    })
    byCompany.forEach((arr, cid) => {
      byCompany.set(cid, sortTasksByUrgency(arr))
    })
    return byCompany
  }, [filteredTasks])

  return (
    <>
      <PageHeader
        title="Tâches / Kanban"
        description="Tableau des tâches"
        breadcrumbs={[{ label: 'Tâches' }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-600 bg-surface dark:bg-slate-800/80 p-1 shadow-soft">
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value as PriorityFilter)}
                className="rounded-full border-0 bg-transparent px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-0"
                aria-label="Filtrer par priorité"
              >
                <option value="all">Toutes priorités</option>
                <option value="high">Haute</option>
                <option value="medium">Moyenne</option>
                <option value="low">Basse</option>
              </select>
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-600" />
              <select
                value={filterDeadline}
                onChange={(e) => setFilterDeadline(e.target.value as DeadlineFilter)}
                className="rounded-full border-0 bg-transparent px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-0"
                aria-label="Filtrer par échéance"
              >
                <option value="all">Toutes échéances</option>
                <option value="overdue">En retard</option>
                <option value="today">Aujourd'hui</option>
                <option value="soon">Cette semaine</option>
              </select>
            </div>
            <div className="flex rounded-full border border-slate-200/80 dark:border-slate-600 bg-surface dark:bg-slate-800/80 p-1 shadow-soft">
            <button
              type="button"
              onClick={() => setViewMode('status')}
              className={cn(
                'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
                viewMode === 'status' ? 'bg-gradient-to-r from-primary-500 to-primary-700 text-white shadow-soft' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              )}
            >
              <LayoutGrid className="h-4 w-4" />
              Par statut
            </button>
            <button
              type="button"
              onClick={() => setViewMode('company')}
              className={cn(
                'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200',
                viewMode === 'company' ? 'bg-gradient-to-r from-primary-500 to-primary-700 text-white shadow-soft' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              )}
            >
              <Building2 className="h-4 w-4" />
              Par société
            </button>
          </div>
          </div>
        }
      />

      {viewMode === 'status' && (
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {COLS.map((col) => (
              <Card key={col} className="overflow-hidden">
                <CardContent className="p-4">
                  <h3 className="mb-4 font-semibold text-slate-900 dark:text-slate-100">{COL_LABELS[col]}</h3>
                  <DroppableColumn id={col}>
                    <SortableContext
                      items={tasksByStatus[col].map((t) => t.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <KanbanBoard
                        tasks={tasksByStatus[col]}
                        onTaskClick={(id) => setDetailTaskId(id)}
                      />
                    </SortableContext>
                  </DroppableColumn>
                </CardContent>
              </Card>
            ))}
          </div>
        </DndContext>
      )}

      {viewMode === 'company' && (
        <div className="space-y-6">
          {companies.map((company) => {
            const companyTasks = tasksByCompany.get(company.id) ?? []
            if (companyTasks.length === 0) return null
            return (
              <Card key={company.id}>
                <CardContent className="p-5">
                  <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                    <span className="rounded-full bg-primary-100 dark:bg-primary-900/50 px-3 py-1 text-sm text-primary-700 dark:text-primary-300 ring-1 ring-primary-200 dark:ring-primary-700">
                      {company.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">({companyTasks.length} tâche{companyTasks.length > 1 ? 's' : ''})</span>
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {companyTasks.map((task) => (
                      <TaskCard key={task.id} task={task} onTaskClick={(id) => setDetailTaskId(id)} />
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
          {filteredTasks.filter((t) => !t.companyId).length > 0 && (
            <Card>
              <CardContent className="p-5">
                <h3 className="mb-4 font-semibold text-slate-900 dark:text-slate-100">Sans société</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sortTasksByUrgency(filteredTasks.filter((t) => !t.companyId)).map((task) => (
                    <TaskCard key={task.id} task={task} onTaskClick={(id) => setDetailTaskId(id)} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <TaskDetailDrawer taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />
    </>
  )
}
