/**
 * Unified status & color intelligence
 * STATUS: Draft→Gray, Sent→Blue, Paid→Green, Overdue→Red, Pending→Amber
 * PRIORITY: Urgent→Pink gradient, High→Coral, Medium→Purple, Low→Blue
 * DUE: overdue→red, <=2 days→orange, <=5 days→yellow, else→blue
 * Calendar: Declaration→sky/indigo, Bilan→purple/pink, Payment→green, Task→cyan, Urgent→pink
 */

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'
export type TaskPriority = 'low' | 'medium' | 'high'

export function statusColor(status: string): 'gray' | 'blue' | 'green' | 'red' | 'amber' {
  switch (status) {
    case 'draft': return 'gray'
    case 'sent': return 'blue'
    case 'paid':
    case 'invoiced': return 'green'
    case 'overdue': return 'red'
    case 'pending':
    case 'ready':
    case 'ready_to_invoice': return 'amber'
    default: return 'gray'
  }
}

export function statusBadgeClass(status: string): string {
  const c = statusColor(status)
  const map: Record<string, string> = {
    gray: 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-600',
    blue: 'bg-gradient-to-r from-sky-100 to-indigo-100 dark:from-sky-900/40 dark:to-indigo-900/40 text-sky-800 dark:text-sky-200 ring-1 ring-sky-200 dark:ring-sky-700',
    green: 'bg-gradient-to-r from-emerald-100 to-lime-100 dark:from-emerald-900/40 dark:to-lime-900/40 text-emerald-800 dark:text-emerald-200 ring-1 ring-emerald-200 dark:ring-emerald-700',
    red: 'bg-gradient-to-r from-rose-100 to-red-100 dark:from-rose-900/40 dark:to-red-900/40 text-red-800 dark:text-red-200 ring-1 ring-red-200 dark:ring-red-700',
    amber: 'bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/40 dark:to-orange-900/40 text-amber-800 dark:text-amber-200 ring-1 ring-amber-200 dark:ring-amber-700',
  }
  return map[c] ?? map.gray
}

export function priorityColor(priority: TaskPriority): 'pink' | 'coral' | 'purple' | 'blue' {
  switch (priority) {
    case 'high': return 'coral'
    case 'medium': return 'purple'
    case 'low': return 'blue'
    default: return 'blue'
  }
}

/** Urgent = pink gradient, High = coral, Medium = purple, Low = blue */
export function priorityBadgeClass(priority: TaskPriority, isUrgent?: boolean): string {
  if (isUrgent)
    return 'bg-gradient-to-r from-pink-400 to-rose-500 dark:from-pink-500 dark:to-rose-600 text-white shadow-soft dark:shadow-glow-rose'
  switch (priority) {
    case 'high':
      return 'bg-gradient-to-r from-amber-400 to-orange-500 dark:from-amber-500 dark:to-orange-600 text-white'
    case 'medium':
      return 'bg-gradient-to-r from-purple-400 to-violet-500 dark:from-purple-500 dark:to-violet-600 text-white'
    case 'low':
      return 'bg-gradient-to-r from-sky-400 to-indigo-500 dark:from-sky-500 dark:to-indigo-600 text-white'
    default:
      return 'bg-gradient-to-r from-sky-400 to-indigo-500 dark:from-sky-500 dark:to-indigo-600 text-white'
  }
}

/** Due date urgency: overdue → red, <=2 days → amber/orange, <=5 days → yellow, else blue */
export function dueDateUrgency(dueDate: string): 'overdue' | 'today' | 'soon' | 'normal' {
  const d = new Date(dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  d.setHours(0, 0, 0, 0)
  const diff = (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  if (diff < 0) return 'overdue'
  if (diff <= 1) return 'today'
  if (diff <= 5) return 'soon'
  return 'normal'
}

export function dueDateBadgeClass(dueDate: string): string {
  const u = dueDateUrgency(dueDate)
  switch (u) {
    case 'overdue':
      return 'bg-gradient-to-r from-red-400 to-rose-500 dark:from-red-500 dark:to-rose-600 text-white shadow-soft dark:shadow-glow-red'
    case 'today':
      return 'bg-gradient-to-r from-orange-400 to-amber-500 dark:from-orange-500 dark:to-amber-600 text-white'
    case 'soon':
      return 'bg-gradient-to-r from-yellow-400 to-amber-400 dark:from-yellow-500 dark:to-amber-500 text-slate-900 dark:text-slate-100'
    default:
      return 'bg-gradient-to-r from-sky-100 to-indigo-100 dark:from-sky-900/40 dark:to-indigo-900/40 text-sky-800 dark:text-sky-200 ring-1 ring-sky-200 dark:ring-sky-700'
  }
}

/** Calendar event: Declaration→sky/indigo, Bilan→purple/pink, Paiement→green, Overdue→red, Task→cyan, Urgent→pink */
export function calendarEventClass(type: string, isOverdue?: boolean, isUrgent?: boolean): string {
  const base = 'rounded-full px-2 py-0.5 text-xs font-medium text-white shadow-soft'
  if (isOverdue) return `${base} bg-gradient-to-r from-red-400 to-rose-500 dark:from-red-500 dark:to-rose-600 dark:shadow-glow-red`
  if (isUrgent) return `${base} bg-gradient-to-r from-pink-400 to-rose-500 dark:from-pink-500 dark:to-rose-600 dark:shadow-glow-rose`
  switch (type) {
    case 'declaration':
      return `${base} bg-gradient-to-r from-sky-400 to-indigo-500 dark:from-sky-500 dark:to-indigo-600`
    case 'bilan':
      return `${base} bg-gradient-to-r from-purple-400 to-pink-500 dark:from-purple-500 dark:to-pink-600`
    case 'paiement':
      return `${base} bg-gradient-to-r from-emerald-400 to-lime-500 dark:from-emerald-500 dark:to-lime-600`
    case 'task':
      return `${base} bg-gradient-to-r from-cyan-400 to-teal-500 dark:from-cyan-500 dark:to-teal-600`
    default:
      return `${base} bg-slate-500 dark:bg-slate-600`
  }
}

/** Kanban column background tint classes */
export const kanbanColumnTint: Record<string, string> = {
  todo: 'bg-sky-50/80 dark:bg-sky-900/20',
  in_progress: 'bg-teal-50/80 dark:bg-teal-900/20',
  in_review: 'bg-purple-50/80 dark:bg-purple-900/20',
  done: 'bg-lime-50/80 dark:bg-lime-900/20',
}

/** Company badge color (pastel circle) - deterministic from company id */
export function companyBadgeClass(companyId: string): string {
  const n = companyId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const tints = [
    'bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 ring-1 ring-sky-200 dark:ring-sky-700',
    'bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200 ring-1 ring-violet-200 dark:ring-violet-700',
    'bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200 ring-1 ring-teal-200 dark:ring-teal-700',
    'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 ring-1 ring-amber-200 dark:ring-amber-700',
    'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 ring-1 ring-rose-200 dark:ring-rose-700',
    'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 ring-1 ring-indigo-200 dark:ring-indigo-700',
  ]
  return tints[n % tints.length]
}
