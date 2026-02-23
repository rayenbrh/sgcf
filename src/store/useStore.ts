import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuid } from 'uuid'
import type {
  User,
  Role,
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
  PricingOverride,
  TaskComment,
  InvoiceLine,
} from '@/types'
import {
  DEMO_USERS,
  CLIENTS,
  COMPANIES,
  COMPANY_TYPES,
  CALENDAR_TEMPLATES,
  DUE_ITEMS,
  INVOICES,
  PAYMENTS,
  FOLDERS,
  FILES,
  TASKS,
  EMAIL_THREADS,
  AI_RUNS,
  PRICING_OVERRIDES,
  AI_TEMPLATES,
  getCompanyIdsForUser,
  getClientIdsForUser,
} from '@/mock/seed'
import { addMonths, setDate, setMonth, setYear, format } from 'date-fns'

interface AuthState {
  user: User | null
  login: (userId: string) => void
  logout: () => void
  isAllowed: (role: Role) => boolean
}

interface AppState {
  users: User[]
  clients: Client[]
  companies: Company[]
  companyTypes: CompanyType[]
  calendarTemplates: CalendarTemplate[]
  dueItems: DueItem[]
  invoices: Invoice[]
  payments: Payment[]
  folders: Folder[]
  files: FileEntry[]
  tasks: Task[]
  emailThreads: EmailThread[]
  aiRuns: AIRun[]
  pricingOverrides: PricingOverride[]
  aiTemplates: { id: string; name: string; description: string; allowedRoles: Role[] }[]
}

interface AppActions {
  addUser: (u: Omit<User, 'id' | 'createdAt'>) => User
  updateUser: (id: string, patch: Partial<User>) => void
  addClient: (c: Omit<Client, 'id' | 'companies' | 'createdAt'>) => Client
  addCompany: (c: Omit<Company, 'id' | 'createdAt'>) => Company
  addCompanyType: (t: Omit<CompanyType, 'id' | 'createdAt'>) => CompanyType
  addCalendarTemplate: (cal: Omit<CalendarTemplate, 'id'>) => CalendarTemplate
  addDueItemsForCompany: (companyId: string) => void
  markDueItemReady: (id: string) => void
  generateInvoiceFromDueItem: (dueItemId: string) => Invoice | null
  markInvoiceSent: (id: string) => void
  markInvoicePaid: (id: string) => void
  addPayment: (p: Omit<Payment, 'id' | 'createdAt'>) => Payment
  addFolder: (f: Omit<Folder, 'id' | 'createdAt'>) => Folder
  addFile: (f: Omit<FileEntry, 'id' | 'createdAt'>) => FileEntry
  addTask: (t: Omit<Task, 'id' | 'comments' | 'attachments' | 'createdAt' | 'updatedAt'>) => Task
  updateTask: (id: string, patch: Partial<Task>) => void
  moveTask: (id: string, status: Task['status']) => void
  addTaskComment: (taskId: string, comment: Omit<TaskComment, 'id' | 'createdAt'>) => void
  setPricingOverride: (override: PricingOverride) => void
  addAIRun: (run: Omit<AIRun, 'id' | 'createdAt'>) => AIRun
  addInvoice: (inv: Omit<Invoice, 'id' | 'createdAt'>) => Invoice
  hydrate: () => void
}

const initialAppState: AppState = {
  users: DEMO_USERS,
  clients: CLIENTS,
  companies: COMPANIES,
  companyTypes: COMPANY_TYPES,
  calendarTemplates: CALENDAR_TEMPLATES,
  dueItems: DUE_ITEMS,
  invoices: INVOICES,
  payments: PAYMENTS,
  folders: FOLDERS,
  files: FILES,
  tasks: TASKS,
  emailThreads: EMAIL_THREADS,
  aiRuns: AI_RUNS,
  pricingOverrides: PRICING_OVERRIDES,
  aiTemplates: AI_TEMPLATES,
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      login: (userId: string) => {
        const users = useAppStore.getState().users
        const user = users.find((u) => u.id === userId) ?? null
        set({ user })
      },
      logout: () => set({ user: null }),
      isAllowed: (role: Role) => {
        const { user } = get()
        if (!user) return false
        const order: Role[] = ['client', 'employe', 'manager', 'admin']
        return order.indexOf(user.role) >= order.indexOf(role)
      },
    }),
    { name: 'sgcf-auth', partialize: (s) => ({ user: s.user }) }
  )
)

export const useAppStore = create<AppState & AppActions>((set, get) => ({
  ...initialAppState,

  hydrate: () => {
    set(initialAppState)
  },

  addUser: (u) => {
    const user: User = {
      ...u,
      id: uuid(),
      createdAt: new Date().toISOString(),
    }
    set((s) => ({ users: [...s.users, user] }))
    return user
  },

  updateUser: (id, patch) => {
    set((s) => ({
      users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    }))
  },

  addClient: (c) => {
    const client: Client = {
      ...c,
      id: uuid(),
      companies: [],
      createdAt: new Date().toISOString(),
    }
    set((s) => ({ clients: [...s.clients, client] }))
    return client
  },

  addCompany: (c) => {
    const company: Company = {
      ...c,
      id: uuid(),
      createdAt: new Date().toISOString(),
    }
    set((s) => ({
      companies: [...s.companies, company],
      clients: s.clients.map((cl) =>
        cl.id === company.clientId ? { ...cl, companies: [...cl.companies, company.id] } : cl
      ),
    }))
    get().addDueItemsForCompany(company.id)
    const type = get().companyTypes.find((t) => t.id === company.typeId)
    const cal = type ? get().calendarTemplates.find((c) => c.typeId === type.id) : null
    if (cal) {
      set((s) => ({
        folders: [
          ...s.folders,
          {
            id: uuid(),
            name: 'Racine',
            parentId: null,
            clientId: company.clientId,
            companyId: company.id,
            createdAt: new Date().toISOString(),
          },
        ],
      }))
    }
    return company
  },

  addCompanyType: (t) => {
    const type: CompanyType = {
      ...t,
      id: uuid(),
      createdAt: new Date().toISOString(),
    }
    const cal: CalendarTemplate = {
      id: uuid(),
      typeId: type.id,
      declarationRule: { frequency: 'monthly', dueDay: 15 },
      bilanRule: { frequency: 'yearly', dueMonth: 6, dueDay: 30 },
      defaultPricing: { declarationPerMonth: 150, bilanPerYear: 1200 },
    }
    type.calendarTemplateId = cal.id
    set((s) => ({
      companyTypes: [...s.companyTypes, type],
      calendarTemplates: [...s.calendarTemplates, cal],
    }))
    return type
  },

  addCalendarTemplate: (cal) => {
    const c: CalendarTemplate = { ...cal, id: uuid() }
    set((s) => ({ calendarTemplates: [...s.calendarTemplates, c] }))
    return c
  },

  addDueItemsForCompany: (companyId: string) => {
    const company = get().companies.find((c) => c.id === companyId)
    if (!company) return
    const type = get().companyTypes.find((t) => t.id === company.typeId)
    const cal = type ? get().calendarTemplates.find((c) => c.typeId === type.id) : null
    if (!cal) return
    const override = get().pricingOverrides.find((o) => o.companyId === companyId)
    const declAmount = override?.fixe?.declarationPerMonth ?? cal.defaultPricing.declarationPerMonth
    const bilanAmount = override?.fixe?.bilanPerYear ?? cal.defaultPricing.bilanPerYear
    const items: DueItem[] = []
    for (let m = 0; m < 12; m++) {
      const d = addMonths(new Date(), m)
      const period = format(d, 'yyyy-MM')
      const dueDate = setDate(d, cal.declarationRule.dueDay)
      items.push({
        id: uuid(),
        companyId,
        eventType: 'declaration',
        period,
        dueDate: dueDate.toISOString().slice(0, 10),
        amount: declAmount,
        status: 'pending',
        createdAt: new Date().toISOString(),
      })
    }
    const year = new Date().getFullYear()
    const bilanDue = setYear(setMonth(setDate(new Date(), 1), cal.bilanRule.dueMonth - 1), year)
    items.push({
      id: uuid(),
      companyId,
      eventType: 'bilan',
      period: String(year),
      dueDate: setDate(bilanDue, cal.bilanRule.dueDay).toISOString().slice(0, 10),
      amount: bilanAmount,
      status: 'pending',
      createdAt: new Date().toISOString(),
    })
    set((s) => ({ dueItems: [...s.dueItems, ...items] }))
  },

  markDueItemReady: (id: string) => {
    set((s) => ({
      dueItems: s.dueItems.map((d) => (d.id === id ? { ...d, status: 'ready_to_invoice' as const } : d)),
    }))
  },

  generateInvoiceFromDueItem: (dueItemId: string) => {
    const due = get().dueItems.find((d) => d.id === dueItemId)
    if (!due || due.status === 'invoiced') return null
    const company = get().companies.find((c) => c.id === due.companyId)
    const client = company ? get().clients.find((c) => c.id === company.clientId) : null
    if (!company || !client) return null
    const nextNum = get().invoices.length + 1
    const line: InvoiceLine = {
      dueItemId: due.id,
      description: due.eventType === 'declaration' ? `Déclaration ${due.period}` : `Bilan ${due.period}`,
      amount: due.amount,
      period: due.period,
    }
    const inv: Invoice = {
      id: uuid(),
      companyId: company.id,
      clientId: client.id,
      number: `FAC-${new Date().getFullYear()}-${String(nextNum).padStart(3, '0')}`,
      status: 'draft',
      lines: [line],
      total: due.amount,
      createdAt: new Date().toISOString(),
    }
    set((s) => ({
      invoices: [...s.invoices, inv],
      dueItems: s.dueItems.map((d) => (d.id === dueItemId ? { ...d, status: 'invoiced' as const, invoiceId: inv.id } : d)),
    }))
    return inv
  },

  markInvoiceSent: (id: string) => {
    set((s) => ({
      invoices: s.invoices.map((i) => (i.id === id ? { ...i, status: 'sent' as const, sentAt: new Date().toISOString() } : i)),
    }))
  },

  markInvoicePaid: (id: string) => {
    const inv = get().invoices.find((i) => i.id === id)
    if (!inv) return
    const payment: Payment = {
      id: uuid(),
      invoiceId: id,
      amount: inv.total,
      paidAt: new Date().toISOString(),
      method: 'Virement',
      createdAt: new Date().toISOString(),
    }
    set((s) => ({
      invoices: s.invoices.map((i) => (i.id === id ? { ...i, status: 'paid' as const, paidAt: payment.paidAt } : i)),
      payments: [...s.payments, payment],
    }))
  },

  addPayment: (p) => {
    const pay: Payment = { ...p, id: uuid(), createdAt: new Date().toISOString() }
    set((s) => ({ payments: [...s.payments, pay] }))
    return pay
  },

  addInvoice: (inv) => {
    const invoice: Invoice = { ...inv, id: uuid(), createdAt: new Date().toISOString() }
    set((s) => ({ invoices: [...s.invoices, invoice] }))
    return invoice
  },

  addFolder: (f) => {
    const folder: Folder = { ...f, id: uuid(), createdAt: new Date().toISOString() }
    set((s) => ({ folders: [...s.folders, folder] }))
    return folder
  },

  addFile: (f) => {
    const file: FileEntry = { ...f, id: uuid(), createdAt: new Date().toISOString() }
    set((s) => ({ files: [...s.files, file] }))
    return file
  },

  addTask: (t) => {
    const task: Task = {
      ...t,
      id: uuid(),
      comments: [],
      attachments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    set((s) => ({ tasks: [...s.tasks, task] }))
    return task
  },

  updateTask: (id, patch) => {
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
    }))
  },

  moveTask: (id, status) => {
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status, updatedAt: new Date().toISOString() } : t)),
    }))
  },

  addTaskComment: (taskId, comment) => {
    const c: TaskComment = {
      ...comment,
      id: uuid(),
      createdAt: new Date().toISOString(),
    }
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, comments: [...t.comments, c], updatedAt: new Date().toISOString() } : t
      ),
    }))
  },

  setPricingOverride: (override) => {
    set((s) => {
      const rest = s.pricingOverrides.filter((o) => o.companyId !== override.companyId)
      return { pricingOverrides: [...rest, override] }
    })
  },

  addAIRun: (run) => {
    const r: AIRun = { ...run, id: uuid(), createdAt: new Date().toISOString() }
    set((s) => ({ aiRuns: [r, ...s.aiRuns] }))
    if (run.companyId) {
      const rootFolder = get().folders.find((f) => f.companyId === run.companyId && !f.parentId)
      if (rootFolder) {
        get().addFile({
          name: `Document_AI_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.pdf`,
          folderId: rootFolder.id,
          mimeType: 'application/pdf',
          size: 0,
          source: 'ai_studio',
        })
      }
    }
    return r
  },
}))

export function useCanAccessRoute(allowedRoles: Role[]): boolean {
  const user = useAuthStore.getState().user
  if (!user) return false
  return allowedRoles.includes(user.role)
}

export function useFilteredCompanies() {
  const user = useAuthStore((s) => s.user)
  const companies = useAppStore((s) => s.companies)
  if (!user) return []
  const ids = getCompanyIdsForUser(user.role, user.id)
  return companies.filter((c) => ids.includes(c.id))
}

export function useFilteredClients() {
  const user = useAuthStore((s) => s.user)
  const clients = useAppStore((s) => s.clients)
  if (!user) return []
  const ids = getClientIdsForUser(user.role, user.id)
  return clients.filter((c) => ids.includes(c.id))
}
