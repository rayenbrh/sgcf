import type {
  User,
  Client,
  Company,
  CompanyType,
  CalendarTemplate,
  DueItem,
  Invoice,
  Payment,
  Folder,
  FileEntry,
  Task,
  EmailThread,
  AIRun,
  AITemplate,
  PricingOverride,
  Role,
} from '@/types'
import { addMonths, setDate, setMonth, setYear, format } from 'date-fns'

const now = new Date().toISOString()

export const DEMO_USERS: User[] = [
  { id: 'u1', name: 'Admin SGCF', email: 'admin@sgcf.demo', role: 'admin', status: 'active', createdAt: now },
  { id: 'u2', name: 'Marie Manager', email: 'manager@sgcf.demo', role: 'manager', status: 'active', createdAt: now },
  { id: 'u3', name: 'Paul Comptable', email: 'employe@sgcf.demo', role: 'employe', status: 'active', createdAt: now },
  { id: 'u4', name: 'Client Dupont', email: 'client@sgcf.demo', role: 'client', status: 'active', createdAt: now },
]

export const COMPANY_TYPES: CompanyType[] = [
  { id: 'ct1', name: 'SARL', description: 'Société à responsabilité limitée', calendarTemplateId: 'cal1', createdAt: now },
  { id: 'ct2', name: 'Personne Physique', description: 'Activité en nom personnel', calendarTemplateId: 'cal2', createdAt: now },
  { id: 'ct3', name: 'SAS', description: 'Société par actions simplifiée', calendarTemplateId: 'cal3', createdAt: now },
]

export const CALENDAR_TEMPLATES: CalendarTemplate[] = [
  {
    id: 'cal1',
    typeId: 'ct1',
    declarationRule: { frequency: 'monthly', dueDay: 15 },
    bilanRule: { frequency: 'yearly', dueMonth: 5, dueDay: 31 },
    defaultPricing: { declarationPerMonth: 150, bilanPerYear: 1200 },
  },
  {
    id: 'cal2',
    typeId: 'ct2',
    declarationRule: { frequency: 'monthly', dueDay: 19 },
    bilanRule: { frequency: 'yearly', dueMonth: 6, dueDay: 30 },
    defaultPricing: { declarationPerMonth: 80, bilanPerYear: 600 },
  },
  {
    id: 'cal3',
    typeId: 'ct3',
    declarationRule: { frequency: 'monthly', dueDay: 15 },
    bilanRule: { frequency: 'yearly', dueMonth: 6, dueDay: 30 },
    defaultPricing: { declarationPerMonth: 200, bilanPerYear: 2000 },
  },
]

export const CLIENTS: Client[] = [
  { id: 'c1', name: 'Dupont SARL', email: 'contact@dupont.fr', companies: ['co1', 'co2'], createdAt: now },
  { id: 'c2', name: 'Martin & Fils', email: 'martin@martin.fr', companies: ['co3'], createdAt: now },
]

export const COMPANIES: Company[] = [
  { id: 'co1', clientId: 'c1', name: 'Dupont Commerce', typeId: 'ct1', siret: '12345678901234', createdAt: now },
  { id: 'co2', clientId: 'c1', name: 'Dupont Holding', typeId: 'ct3', createdAt: now },
  { id: 'co3', clientId: 'c2', name: 'Martin Consulting', typeId: 'ct2', createdAt: now },
]

function generateDueItems(): DueItem[] {
  const items: DueItem[] = []
  let id = 1
  for (const company of COMPANIES) {
    const type = COMPANY_TYPES.find((t) => t.id === company.typeId)
    const cal = type ? CALENDAR_TEMPLATES.find((c) => c.typeId === type.id) : null
    if (!cal) continue
    const declAmount = cal.defaultPricing.declarationPerMonth
    const bilanAmount = cal.defaultPricing.bilanPerYear
    for (let m = 0; m < 12; m++) {
      const d = addMonths(now, m)
      const period = format(d, 'yyyy-MM')
      const dueDate = setDate(d, cal.declarationRule.dueDay)
      items.push({
        id: `di-${id++}`,
        companyId: company.id,
        eventType: 'declaration',
        period,
        dueDate: dueDate.toISOString().slice(0, 10),
        amount: declAmount,
        status: m < 2 ? 'pending' : m === 2 ? 'ready_to_invoice' : 'pending',
        createdAt: now,
      })
    }
    const year = new Date().getFullYear()
    const bilanDue = setYear(setMonth(setDate(new Date(), 1), cal.bilanRule.dueMonth - 1), year)
    if (bilanDue > new Date()) {
      items.push({
        id: `di-${id++}`,
        companyId: company.id,
        eventType: 'bilan',
        period: String(year),
        dueDate: setDate(bilanDue, cal.bilanRule.dueDay).toISOString().slice(0, 10),
        amount: bilanAmount,
        status: 'pending',
        createdAt: now,
      })
    }
  }
  return items
}

export const DUE_ITEMS = generateDueItems()

export const INVOICES: Invoice[] = [
  {
    id: 'inv1',
    companyId: 'co1',
    clientId: 'c1',
    number: 'FAC-2024-001',
    status: 'paid',
    lines: [{ dueItemId: 'di-1', description: 'Déclaration 01/2024', amount: 150, period: '2024-01' }],
    total: 150,
    sentAt: now,
    paidAt: now,
    createdAt: now,
  },
  {
    id: 'inv2',
    companyId: 'co1',
    clientId: 'c1',
    number: 'FAC-2024-002',
    status: 'sent',
    lines: [{ dueItemId: 'di-2', description: 'Déclaration 02/2024', amount: 150, period: '2024-02' }],
    total: 150,
    sentAt: now,
    createdAt: now,
  },
]

export const PAYMENTS: Payment[] = [
  { id: 'pay1', invoiceId: 'inv1', amount: 150, paidAt: now, method: 'Virement', createdAt: now },
]

export const FOLDERS: Folder[] = [
  { id: 'f1', name: 'Racine', parentId: null, clientId: 'c1', companyId: 'co1', createdAt: now },
  { id: 'f2', name: 'Racine', parentId: null, clientId: 'c1', companyId: 'co2', createdAt: now },
  { id: 'f3', name: 'Racine', parentId: null, clientId: 'c2', companyId: 'co3', createdAt: now },
  { id: 'f4', name: 'Fiscal 2024', parentId: 'f1', clientId: 'c1', companyId: 'co1', createdAt: now },
]

export const FILES: FileEntry[] = [
  { id: 'file1', name: 'Bilan_2023.pdf', folderId: 'f1', mimeType: 'application/pdf', size: 120000, createdAt: now },
  { id: 'file2', name: 'Declaration_01_2024.pdf', folderId: 'f4', mimeType: 'application/pdf', size: 45000, createdAt: now, source: 'ai_studio' },
]

export const TASKS: Task[] = [
  {
    id: 't1',
    title: 'Finaliser déclaration Mars - Dupont Commerce',
    companyId: 'co1',
    priority: 'high',
    dueDate: addMonths(new Date(), 1).toISOString().slice(0, 10),
    assigneeId: 'u3',
    status: 'in_progress',
    comments: [{ id: 'tc1', userId: 'u2', userName: 'Marie Manager', content: 'Priorité client.', createdAt: now }],
    attachments: [],
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 't2',
    title: 'Bilan annuel Martin Consulting',
    companyId: 'co3',
    priority: 'medium',
    dueDate: addMonths(new Date(), 2).toISOString().slice(0, 10),
    assigneeId: 'u3',
    status: 'todo',
    comments: [],
    attachments: [],
    createdAt: now,
    updatedAt: now,
  },
]

export const EMAIL_THREADS: EmailThread[] = [
  { id: 'e1', subject: 'Documents Q1 - Dupont', from: 'contact@dupont.fr', preview: 'Veuillez trouver ci-joint...', date: now, unread: true, folder: 'inbox', clientId: 'c1' },
  { id: 'e2', subject: 'Relance facture FAC-2024-002', from: 'compta@sgcf.demo', preview: 'Nous vous rappelons...', date: now, unread: false, folder: 'sent', companyId: 'co1' },
]

export const AI_TEMPLATES: AITemplate[] = [
  { id: 'tpl1', name: 'Rapport', description: 'Rapport d\'activité', allowedRoles: ['admin', 'manager', 'employe', 'client'] },
  { id: 'tpl2', name: 'Facture', description: 'Génération facture', allowedRoles: ['admin', 'manager', 'employe'] },
  { id: 'tpl3', name: 'Devis', description: 'Devis client', allowedRoles: ['admin', 'manager', 'employe'] },
  { id: 'tpl4', name: 'Contrat', description: 'Contrat type', allowedRoles: ['admin', 'manager', 'employe'] },
]

export const AI_RUNS: AIRun[] = [
  { id: 'run1', templateId: 'tpl2', prompt: 'Facture déclaration janvier 2024', latex: '\\documentclass{article}...', createdAt: now, createdBy: 'u3', companyId: 'co1', documentId: 'file2' },
]

export const PRICING_OVERRIDES: PricingOverride[] = [
  { companyId: 'co2', mode: 'FIXE', fixe: { declarationPerMonth: 250, bilanPerYear: 1800 } },
]

export const AUDIT_ENTRIES: { id: string; userId: string; action: string; targetType: string; targetId: string; createdAt: string }[] = [
  { id: 'a1', userId: 'u1', action: 'CREATE_USER', targetType: 'user', targetId: 'u3', createdAt: now },
  { id: 'a2', userId: 'u2', action: 'CREATE_CLIENT', targetType: 'client', targetId: 'c1', createdAt: now },
]

export function getClientIdsForUser(role: Role, currentUserId?: string): string[] {
  if (role === 'admin' || role === 'manager' || role === 'employe') return CLIENTS.map((c) => c.id)
  if (role === 'client' && currentUserId) {
    const client = CLIENTS.find((c) => c.id === 'c1')
    return client ? [client.id] : []
  }
  return []
}

export function getCompanyIdsForUser(role: Role, currentUserId?: string): string[] {
  if (role === 'admin' || role === 'manager' || role === 'employe') return COMPANIES.map((c) => c.id)
  if (role === 'client' && currentUserId) {
    const client = CLIENTS.find((c) => c.id === 'c1')
    return client ? client.companies : []
  }
  return []
}
