export type Role = 'admin' | 'manager' | 'employe' | 'client'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  clientId?: string
  createdAt: string
}

export interface Client {
  id: string
  name: string
  email: string
  phone?: string
  companies: string[]
  createdAt: string
}

export interface CompanyType {
  id: string
  name: string
  description: string
  calendarTemplateId: string
  createdAt: string
}

export interface CalendarTemplate {
  id: string
  typeId: string
  declarationRule: { frequency: 'monthly'; dueDay: number }
  bilanRule: { frequency: 'yearly'; dueMonth: number; dueDay: number }
  defaultPricing: {
    declarationPerMonth: number
    bilanPerYear: number
  }
}

export interface Company {
  id: string
  clientId: string
  name: string
  typeId: string
  siret?: string
  createdAt: string
}

export type PricingMode = 'FIXE' | 'PAR_PERIODE'

export interface PricingOverride {
  companyId: string
  mode: PricingMode
  fixe?: { declarationPerMonth: number; bilanPerYear: number }
  parPeriode?: Record<string, number> // YYYY-MM or 'bilan-YYYY' -> amount
}

export type DueItemStatus = 'pending' | 'ready' | 'ready_to_invoice' | 'invoiced' | 'paid' | 'overdue'

export interface DueItem {
  id: string
  companyId: string
  eventType: 'declaration' | 'bilan'
  period: string // YYYY-MM or YYYY
  dueDate: string
  amount: number
  status: DueItemStatus
  invoiceId?: string
  createdAt: string
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'

export interface InvoiceLine {
  dueItemId: string
  description: string
  amount: number
  period: string
}

export interface Invoice {
  id: string
  companyId: string
  clientId: string
  number: string
  status: InvoiceStatus
  lines: InvoiceLine[]
  total: number
  sentAt?: string
  paidAt?: string
  createdAt: string
}

export interface Payment {
  id: string
  invoiceId: string
  amount: number
  paidAt: string
  method: string
  createdAt: string
}

export interface Folder {
  id: string
  name: string
  parentId: string | null
  clientId: string
  companyId: string
  createdAt: string
}

export interface FileEntry {
  id: string
  name: string
  folderId: string
  mimeType: string
  size: number
  createdAt: string
  createdBy?: string
  source?: 'upload' | 'ai_studio'
}

export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface Task {
  id: string
  title: string
  companyId?: string
  priority: 'low' | 'medium' | 'high'
  dueDate?: string
  assigneeId?: string
  status: TaskStatus
  comments: TaskComment[]
  attachments: string[]
  createdAt: string
  updatedAt: string
}

export interface TaskComment {
  id: string
  userId: string
  userName: string
  content: string
  createdAt: string
}

export interface CalendarEvent {
  id: string
  title: string
  date: string
  type: 'due_item' | 'task' | 'meeting'
  status: string
  color?: string
  companyName?: string
  clientName?: string
  priority?: string
  dueItemId?: string
  taskId?: string
  companyId?: string
  metadata?: Record<string, unknown>
}

export interface EmailThread {
  id: string
  subject: string
  from: string
  preview: string
  date: string
  unread: boolean
  folder: string
  clientId?: string
  companyId?: string
  taskId?: string
}

export interface AIRun {
  id: string
  templateId: string
  prompt: string
  latex: string
  createdAt: string
  createdBy: string
  companyId?: string
  documentId?: string
}

export interface AITemplate {
  id: string
  name: string
  description: string
  allowedRoles: Role[]
}

export interface AuditEntry {
  id: string
  userId: string
  action: string
  targetType: string
  targetId: string
  createdAt: string
  details?: Record<string, unknown>
}
