import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  parseISO,
  isValid,
  isWithinInterval,
} from 'date-fns'
import { fr } from 'date-fns/locale/fr'
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useBreakpoint } from '@/hooks/useBreakpoint'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import type { CalendarEvent } from '@/types'

function normalizeEvents(payload: unknown): CalendarEvent[] {
  if (Array.isArray(payload)) {
    return payload as CalendarEvent[]
  }
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const inner = (payload as { data?: unknown }).data
    if (Array.isArray(inner)) {
      return inner as CalendarEvent[]
    }
  }
  return []
}

export function CalendarPage() {
  const { isMobile } = useBreakpoint()
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'month' | 'agenda'>('month')
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)

  useEffect(() => {
    if (isMobile) {
      setView('agenda')
    } else {
      setView('month')
    }
  }, [isMobile])

  const fetchEvents = useCallback(async (date: Date) => {
    const start = startOfMonth(date)
    const end = endOfMonth(date)
    const gridStart = startOfWeek(start, { weekStartsOn: 1 })
    const gridEnd = endOfWeek(end, { weekStartsOn: 1 })

    const params = {
      dateFrom: gridStart.toISOString(),
      dateTo: gridEnd.toISOString(),
    }

    setIsLoading(true)
    setError(null)
    try {
      const res = await api.get<CalendarEvent[] | { data: CalendarEvent[] }>('/calendar', params)
      const raw = res.success ? res.data : undefined
      setEvents(normalizeEvents(raw))
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur lors du chargement'
      setError(message)
      setEvents([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchEvents(currentDate)
  }, [currentDate, fetchEvents])

  const getEventsForDay = useCallback(
    (day: Date): CalendarEvent[] => {
      return events.filter((event) => {
        const eventDate =
          typeof event.date === 'string' ? parseISO(event.date) : new Date(event.date as string)
        return isValid(eventDate) && isSameDay(eventDate, day)
      })
    },
    [events]
  )

  const getDayColor = useCallback(
    (day: Date): string => {
      const dayEvents = getEventsForDay(day)
      if (dayEvents.length === 0) return ''
      const hasOverdue = dayEvents.some(
        (e) => e.type === 'due_item' && e.status === 'overdue'
      )
      if (hasOverdue) return 'bg-status-dangerBg'
      const hasReady = dayEvents.some((e) => e.type === 'due_item' && e.status === 'ready')
      if (hasReady) return 'bg-status-warningBg'
      return 'bg-status-infoBg'
    },
    [getEventsForDay]
  )

  const weeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 })
    const days: Date[] = []
    let cursor = start
    while (cursor <= end) {
      days.push(cursor)
      cursor = addDays(cursor, 1)
    }
    const chunk: Date[][] = []
    for (let i = 0; i < days.length; i += 7) {
      chunk.push(days.slice(i, i + 7))
    }
    return chunk
  }, [currentDate])

  const eventsThisMonth = useMemo(() => {
    const start = startOfMonth(currentDate)
    const end = endOfMonth(currentDate)
    return events.filter((e) => {
      const d = typeof e.date === 'string' ? parseISO(e.date) : new Date(e.date as string)
      return isValid(d) && isWithinInterval(d, { start, end })
    })
  }, [events, currentDate])

  const agendaSorted = useMemo(() => {
    return [...events].sort((a, b) => {
      const da = typeof a.date === 'string' ? parseISO(a.date) : new Date(a.date as string)
      const db = typeof b.date === 'string' ? parseISO(b.date) : new Date(b.date as string)
      return da.getTime() - db.getTime()
    })
  }, [events])

  const agendaByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const ev of agendaSorted) {
      const d = typeof ev.date === 'string' ? parseISO(ev.date) : new Date(ev.date as string)
      if (!isValid(d)) continue
      const key = format(d, 'yyyy-MM-dd')
      const list = map.get(key) ?? []
      list.push(ev)
      map.set(key, list)
    }
    return map
  }, [agendaSorted])

  const today = new Date()

  const openDayPanel = (day: Date) => {
    setSelectedDay(day)
  }

  const closeDayPanel = () => setSelectedDay(null)

  const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : []

  return (
    <div className="space-y-4">
      <div className="glass-sm flex flex-col gap-3 rounded-xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-content-primary">Calendrier</h1>
          <p className="text-sm text-content-muted">
            {eventsThisMonth.length} événement{eventsThisMonth.length === 1 ? '' : 's'} ce mois
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="glass-sm flex rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setView('month')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                view === 'month' ? 'bg-primary text-white' : 'text-content-secondary'
              )}
            >
              Mois
            </button>
            <button
              type="button"
              onClick={() => setView('agenda')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                view === 'agenda' ? 'bg-primary text-white' : 'text-content-secondary'
              )}
            >
              Agenda
            </button>
          </div>
          <button
            type="button"
            onClick={() => void fetchEvents(currentDate)}
            className="glass-sm inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-content-secondary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div className="glass rounded-xl p-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-status-danger" />
          <p className="text-content-secondary">{error}</p>
          <button
            type="button"
            onClick={() => void fetchEvents(currentDate)}
            className="btn-glass-primary mt-3 rounded-lg px-4 py-2 text-sm text-white"
          >
            Réessayer
          </button>
        </div>
      )}

      <div className="clay overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-border-default/50 p-4">
          <button
            type="button"
            onClick={() => setCurrentDate((d) => subMonths(d, 1))}
            className="glass-sm rounded-lg p-2 text-content-secondary"
            aria-label="Mois précédent"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <p className="text-xl font-bold capitalize text-content-primary">
              {format(currentDate, 'MMMM yyyy', { locale: fr })}
            </p>
            <button
              type="button"
              onClick={() => setCurrentDate(new Date())}
              className="mt-1 text-xs font-medium text-primary hover:underline"
            >
              Aujourd’hui
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCurrentDate((d) => addMonths(d, 1))}
            className="glass-sm rounded-lg p-2 text-content-secondary"
            aria-label="Mois suivant"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-7 gap-1 p-2 md:p-4">
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={i} className="h-16 animate-pulse rounded-lg bg-app-surface2 md:h-24" />
            ))}
          </div>
        ) : view === 'month' ? (
          <div className="p-2 md:p-4">
            <div className="mb-2 grid grid-cols-7 gap-1">
              {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => (
                <div
                  key={d}
                  className="text-center text-xs font-medium uppercase text-content-muted"
                >
                  {d}
                </div>
              ))}
            </div>
            {!error && !isLoading && events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Aucun événement ce mois-ci"
                description="Les échéances et tâches de cette période s'afficheront ici."
              />
            ) : (
            weeks.map((row, wi) => (
              <div key={wi} className="grid grid-cols-7 gap-1">
                {row.map((day) => {
                  const inMonth = isSameMonth(day, currentDate)
                  const isToday = isSameDay(day, today)
                  const dayEvents = getEventsForDay(day)
                  const tint = getDayColor(day)
                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      onClick={() => openDayPanel(day)}
                      className={cn(
                        'relative min-h-[60px] cursor-pointer rounded-lg p-1.5 transition-colors md:min-h-[100px] md:p-2',
                        !inMonth && 'opacity-40',
                        isToday && 'ring-2 ring-primary ring-inset',
                        tint
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                          isToday ? 'bg-primary text-white' : 'text-content-secondary'
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                      {isMobile ? (
                        <div className="mt-1 flex flex-wrap gap-0.5">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: ev.color ?? '#64748b' }}
                              title={ev.title}
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="mt-1 space-y-0.5">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <div
                              key={ev.id}
                              className="badge-glass truncate px-1.5 py-0.5 text-xs font-medium text-white"
                              style={{ backgroundColor: ev.color ?? '#3b82f6' }}
                            >
                              {ev.title}
                            </div>
                          ))}
                          {dayEvents.length > 3 && (
                            <p className="text-xs text-content-muted">
                              +{dayEvents.length - 3} autre{dayEvents.length - 3 > 1 ? 's' : ''}
                            </p>
                          )}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )))}
          </div>
        ) : (
          <div className="space-y-6 p-4">
            {agendaSorted.length === 0 && !error ? (
              <EmptyState
                icon={CalendarDays}
                title="Aucun événement ce mois-ci"
                description="Les échéances et tâches de cette période s'afficheront ici."
                size="md"
              />
            ) : (
              Array.from(agendaByDay.entries()).map(([key, list]) => {
                const d = parseISO(key)
                if (!isValid(d)) return null
                return (
                  <div key={key}>
                    <p className="mb-2 font-medium capitalize text-content-secondary">
                      {format(d, 'EEEE d MMMM yyyy', { locale: fr })}
                    </p>
                    <ul className="space-y-2">
                      {list.map((ev) => (
                        <li
                          key={ev.id}
                          className="glass-sm flex gap-3 rounded-xl p-3"
                        >
                          <span
                            className="w-1 shrink-0 rounded-full"
                            style={{ backgroundColor: ev.color ?? '#64748b' }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-content-primary">{ev.title}</p>
                            {ev.companyName && (
                              <p className="text-sm text-content-muted">{ev.companyName}</p>
                            )}
                            <div className="mt-1 flex flex-wrap gap-1">
                              <span className="badge-glass rounded-full px-2 py-0.5 text-xs text-content-secondary">
                                {ev.type === 'due_item' ? 'Échéance' : 'Tâche'}
                              </span>
                              <span className="badge-glass rounded-full px-2 py-0.5 text-xs text-content-muted">
                                {ev.status}
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {selectedDay && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm md:items-center"
          role="presentation"
          onClick={closeDayPanel}
        >
          <div
            className="modal-glass max-h-[80vh] w-full max-w-lg overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize text-content-primary">
                {format(selectedDay, 'EEEE d MMMM yyyy', { locale: fr })}
              </h2>
              <button
                type="button"
                onClick={closeDayPanel}
                className="text-sm text-content-muted hover:text-content-primary"
              >
                Fermer
              </button>
            </div>
            {selectedDayEvents.length === 0 ? (
              <p className="text-sm text-content-muted">Aucun événement ce jour.</p>
            ) : (
              <ul className="space-y-3">
                {selectedDayEvents.map((ev) => {
                  const meta = ev.metadata as { amount?: number; type?: string } | undefined
                  return (
                    <li
                      key={ev.id}
                      className="glass-sm flex gap-3 rounded-xl p-3"
                    >
                      <span
                        className="mt-1 h-10 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: ev.color ?? '#3b82f6' }}
                      />
                      <div>
                        <p className="font-medium text-content-primary">{ev.title}</p>
                        <p className="text-xs text-content-muted">
                          {ev.companyName ?? '—'} · {ev.type === 'due_item' ? 'Échéance' : 'Tâche'}
                        </p>
                        {meta?.amount != null && (
                          <p className="mt-1 text-sm text-content-secondary">{meta.amount} TND</p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
