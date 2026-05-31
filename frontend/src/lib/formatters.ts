import {
  format,
  parseISO,
  isValid,
  formatDistanceToNow,
} from 'date-fns'
import { fr } from 'date-fns/locale/fr'

export function clientFullName(c: { firstName: string; lastName: string }): string {
  return `${c.firstName} ${c.lastName}`.trim()
}

export function mongoId(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (value && typeof value === 'object' && value !== null && 'toString' in value) {
    return String((value as { toString: () => string }).toString())
  }
  return ''
}

export function formatAmount(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '0,000 TND'
  }
  return new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency: 'TND',
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount)
}

export function formatDate(
  date: string | Date | null | undefined,
  fmt = 'dd/MM/yyyy'
): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return '—'
    return format(d, fmt, { locale: fr })
  } catch {
    return '—'
  }
}

export function formatDateLong(date: string | Date | null | undefined): string {
  return formatDate(date, 'd MMMM yyyy')
}

export function formatDateTime(date: string | Date | null | undefined): string {
  return formatDate(date, "dd/MM/yyyy 'à' HH:mm")
}

export function formatRelativeTime(date: string | Date | null | undefined): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return '—'
    return formatDistanceToNow(d, {
      addSuffix: true,
      locale: fr,
    })
  } catch {
    return '—'
  }
}

export function formatStatus(status: string): string {
  const map: Record<string, string> = {
    pending: 'En attente',
    overdue: 'En retard',
    ready: 'Prêt',
    invoiced: 'Facturé',
    paid: 'Payé',
    draft: 'Brouillon',
    sent: 'Envoyée',
    cancelled: 'Annulée',
    todo: 'À faire',
    in_progress: 'En cours',
    done: 'Terminé',
    active: 'Actif',
    inactive: 'Inactif',
  }
  return map[status] ?? status
}
