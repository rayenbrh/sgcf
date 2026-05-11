import { useCallback, useEffect, useMemo, useState } from 'react'
import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { PageHeader, EmptyState } from '@/components/ui'
import { CheckSquare } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/Card'
import { toast } from '@/store/useToastStore'
import { KanbanBoard, sortTasksByUrgency, TaskCard } from './KanbanBoard'
import { TaskDetailDrawer } from './TaskDetailDrawer'
import { api } from '@/lib/api'
import { mongoId } from '@/lib/formatters'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBreakpoint } from '@/hooks/useBreakpoint'

const COLS = ['todo', 'in_progress', 'done'] as const
type Col = (typeof COLS)[number]

export interface ApiTask {
  _id: string
  title: string
  status: Col
  priority: 'low' | 'medium' | 'high'
  dueDate?: string
  companyId?: string
}

interface CompanyMini {
  _id: string
  name: string
}

export function TasksPage() {
  const { isMobile } = useBreakpoint()
  const [tasks, setTasks] = useState<ApiTask[]>([])
  const [companies, setCompanies] = useState<CompanyMini[]>([])
  const [loading, setLoading] = useState(true)
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null)
  const [tab, setTab] = useState<Col>('todo')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const load = useCallback(() => {
    setLoading(true)
    void Promise.all([
      api.get<ApiTask[]>('/tasks', { page: 1, limit: 200 }),
      api.get<CompanyMini[]>('/companies', { page: 1, limit: 200 }),
    ])
      .then(([tRes, cRes]) => {
        if (tRes.success && tRes.data) {
          setTasks(tRes.data)
        }
        if (cRes.success && cRes.data) {
          setCompanies(cRes.data)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const companyName = useMemo(() => {
    const m = new Map<string, string>()
    companies.forEach((c) => m.set(mongoId(c._id), c.name))
    return m
  }, [companies])

  const tasksByStatus = useMemo(() => {
    const out: Record<Col, ApiTask[]> = { todo: [], in_progress: [], done: [] }
    tasks.forEach((t) => {
      out[t.status].push(t)
    })
    COLS.forEach((c) => {
      out[c] = sortTasksByUrgency(out[c])
    })
    return out
  }, [tasks])

  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event
    if (!over) {
      return
    }
    const taskId = String(active.id)
    let status: Col | null = null
    if (COLS.includes(String(over.id) as Col)) {
      status = String(over.id) as Col
    } else {
      const overTask = tasks.find((t) => mongoId(t._id) === String(over.id))
      if (overTask) {
        status = overTask.status
      }
    }
    if (!status) {
      return
    }
    try {
      await api.patch(`/tasks/${taskId}/status`, { status })
      setTasks((prev) => prev.map((t) => (mongoId(t._id) === taskId ? { ...t, status } : t)))
      toast('success', 'Tâche mise à jour')
    } catch {
      toast('error', 'Impossible de déplacer la tâche')
    }
  }

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (tasks.length === 0) {
    return (
      <>
        <PageHeader title="Tâches" description="Kanban" breadcrumbs={[{ label: 'Tâches' }]} />
        <EmptyState
          icon={CheckSquare}
          title="Aucune tâche"
          description="Créez des tâches pour organiser le travail de votre équipe."
        />
      </>
    )
  }

  return (
    <>
      <PageHeader title="Tâches" description="Kanban" breadcrumbs={[{ label: 'Tâches' }]} />
      {isMobile ? (
        <Card>
          <CardContent className="flex gap-2 p-2">
            {COLS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTab(c)}
                className={`flex-1 rounded-md py-2 text-xs font-medium ${tab === c ? 'bg-primary text-white' : 'bg-app-surface2 text-content-secondary'}`}
              >
                {c === 'todo' ? 'À faire' : c === 'in_progress' ? 'En cours' : 'Terminé'}
              </button>
            ))}
          </CardContent>
          <CardContent className="min-h-[200px] space-y-2 p-4">
            {tasksByStatus[tab].map((t) => (
              <TaskCard
                key={mongoId(t._id)}
                task={{ ...t, id: mongoId(t._id), status: t.status === 'in_progress' ? 'in_progress' : t.status }}
                companyName={t.companyId ? companyName.get(t.companyId) : undefined}
                onOpen={() => setDetailTaskId(mongoId(t._id))}
              />
            ))}
          </CardContent>
        </Card>
      ) : (
        <DndContext sensors={sensors} onDragEnd={(e) => void handleDragEnd(e)}>
          <KanbanBoard
            tasksByStatus={tasksByStatus}
            companyName={companyName}
            onOpenTask={setDetailTaskId}
          />
        </DndContext>
      )}
      <TaskDetailDrawer taskId={detailTaskId} onClose={() => setDetailTaskId(null)} onUpdated={load} />
    </>
  )
}
