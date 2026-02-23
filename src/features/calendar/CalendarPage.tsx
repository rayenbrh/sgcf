import { useState, useMemo } from 'react'
import { PageHeader } from '@/components/ui'
import { Card, CardContent } from '@/components/ui/Card'
import { useAppStore } from '@/store/useStore'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth } from 'date-fns'
import { fr } from 'date-fns/locale/fr'
import { calendarEventClass } from '@/lib/statusColors'
import { Link } from 'react-router-dom'

export function CalendarPage() {
  const [current, setCurrent] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const dueItems = useAppStore((s) => s.dueItems)
  const tasks = useAppStore((s) => s.tasks)
  const companies = useAppStore((s) => s.companies)
  const invoices = useAppStore((s) => s.invoices)

  const start = startOfMonth(current)
  const end = endOfMonth(current)
  const days = eachDayOfInterval({ start, end })
  const firstDay = start.getDay()
  const padding = firstDay === 0 ? 6 : firstDay - 1

  const eventsForDate = (date: Date) => {
    const d = format(date, 'yyyy-MM-dd')
    const due = dueItems.filter((di) => di.dueDate === d)
    const taskDue = tasks.filter((t) => t.dueDate === d)
    return { due, taskDue }
  }

  const selectedDue = useMemo(() => selectedDate ? dueItems.filter((d) => d.dueDate === selectedDate) : [], [selectedDate, dueItems])
  const selectedTasks = useMemo(() => selectedDate ? tasks.filter((t) => t.dueDate === selectedDate) : [], [selectedDate, tasks])
  const selectedInvoices = useMemo(() => {
    if (!selectedDate) return []
    return invoices.filter((i) => i.sentAt?.startsWith(selectedDate) || i.paidAt?.startsWith(selectedDate))
  }, [selectedDate, invoices])

  return (
    <>
      <PageHeader title="Calendrier" description="Événements et échéances" breadcrumbs={[{ label: 'Calendrier' }]} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrent((c) => new Date(c.getFullYear(), c.getMonth() - 1))}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 transition-all hover:bg-primary-50 dark:hover:bg-slate-700 hover:text-primary-700 dark:hover:text-primary-300"
                >
                  ←
                </button>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{format(current, 'MMMM yyyy', { locale: fr })}</h2>
                <button
                  type="button"
                  onClick={() => setCurrent((c) => new Date(c.getFullYear(), c.getMonth() + 1))}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 transition-all hover:bg-primary-50 dark:hover:bg-slate-700 hover:text-primary-700 dark:hover:text-primary-300"
                >
                  →
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-sm">
                {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
                  <div key={d} className="py-1 font-medium text-slate-500 dark:text-slate-400">{d}</div>
                ))}
                {Array.from({ length: padding }).map((_, i) => (
                  <div key={`pad-${i}`} />
                ))}
                {days.map((day) => {
                  const { due, taskDue } = eventsForDate(day)
                  const hasEvents = due.length > 0 || taskDue.length > 0
                  const isSelected = selectedDate === format(day, 'yyyy-MM-dd')
                  const today = format(new Date(), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      onClick={() => setSelectedDate(format(day, 'yyyy-MM-dd'))}
                      className={`min-h-[88px] rounded-xl border p-2 text-left transition-all ${
                        isSameMonth(day, current) ? 'bg-surface dark:bg-slate-800/80' : 'bg-slate-50/50 dark:bg-slate-800/40 text-slate-400'
                      } ${isSelected ? 'ring-2 ring-primary-500 dark:ring-primary-400 shadow-glow' : ''} ${today ? 'ring-1 ring-primary-300 dark:ring-primary-500' : ''} hover:bg-primary-50/50 dark:hover:bg-slate-700/50`}
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">{format(day, 'd')}</span>
                      {hasEvents && (
                        <div className="mt-1 space-y-1">
                          {due.slice(0, 2).map((d) => {
                            const isOverdue = !!(d.dueDate && new Date(d.dueDate) < new Date())
                            return (
                              <div
                                key={d.id}
                                className={`truncate rounded-full px-1.5 py-0.5 text-xs font-medium ${calendarEventClass(d.eventType, isOverdue, false)}`}
                                title={`${d.eventType} — ${companies.find((c) => c.id === d.companyId)?.name}`}
                              >
                                {d.eventType === 'declaration' ? 'Décl.' : 'Bilan'}
                              </div>
                            )
                          })}
                          {taskDue.slice(0, 2).map((t) => {
                            const isOverdue = !!(t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'done')
                            const isUrgent = isOverdue && t.priority === 'high'
                            return (
                              <div
                                key={t.id}
                                className={`truncate rounded-full px-1.5 py-0.5 text-xs font-medium ${calendarEventClass('task', isOverdue, isUrgent)}`}
                                title={t.title}
                              >
                                Tâche
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {selectedDate && (
          <Card className="h-fit">
            <CardContent className="p-5">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                {format(new Date(selectedDate), 'd MMMM yyyy', { locale: fr })}
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tâches, échéances et factures</p>
              <div className="mt-4 space-y-4">
                {selectedDue.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Échéances</h4>
                    <ul className="space-y-2">
                      {selectedDue.map((d) => (
                        <li key={d.id} className="rounded-xl bg-sky-50/80 dark:bg-sky-900/30 px-3 py-2 text-sm ring-1 ring-sky-200/50 dark:ring-sky-700/50">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{companies.find((c) => c.id === d.companyId)?.name}</span>
                          <span className="text-slate-600 dark:text-slate-400"> — {d.eventType === 'declaration' ? 'Déclaration' : 'Bilan'} {d.period}</span>
                          <Link to="/due-items" className="ml-2 text-primary-600 dark:text-primary-400 hover:underline">Voir</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {selectedTasks.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Tâches</h4>
                    <ul className="space-y-2">
                      {selectedTasks.map((t) => (
                        <li key={t.id} className="rounded-xl bg-cyan-50/80 dark:bg-cyan-900/30 px-3 py-2 text-sm ring-1 ring-cyan-200/50 dark:ring-cyan-700/50">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{t.title}</span>
                          <Link to="/tasks" className="ml-2 text-primary-600 dark:text-primary-400 hover:underline">Ouvrir</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {selectedInvoices.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Factures</h4>
                    <ul className="space-y-2">
                      {selectedInvoices.map((i) => (
                        <li key={i.id} className="rounded-xl bg-emerald-50/80 dark:bg-emerald-900/30 px-3 py-2 text-sm ring-1 ring-emerald-200/50 dark:ring-emerald-700/50">
                          <span className="font-medium text-slate-900 dark:text-slate-100">{i.number}</span>
                          <Link to={`/invoices/${i.id}`} className="ml-2 text-primary-600 dark:text-primary-400 hover:underline">Voir</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {selectedDue.length === 0 && selectedTasks.length === 0 && selectedInvoices.length === 0 && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Aucun événement ce jour.</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
