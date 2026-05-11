export type UserRole = "admin" | "manager" | "employee" | "client";

export interface JwtPayload {
  userId: string;
  role: UserRole;
  email: string;
  iat?: number;
  exp?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  pagination?: PaginationMeta;
}

export interface IUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  clientId?: string;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompanyType {
  _id: string;
  name: string;
  description?: string;
  fiscalCalendar: {
    declarationType: string;
    declarationAmount: number;
    balanceType: string;
    balanceAmount: number;
  };
  isActive: boolean;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PricingMode = "default" | "fixed" | "custom";

export interface IMonthlyAmount {
  month: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  amount: number;
}

export interface IPricingOverride {
  mode: PricingMode;
  fixedMonthlyAmount?: number;
  fixedAnnualAmount?: number;
  customMonthlyAmounts?: IMonthlyAmount[];
}

export interface IClient {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  notes?: string;
  userId?: string;
  isActive: boolean;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompany {
  _id: string;
  name: string;
  taxId?: string;
  address?: string;
  phone?: string;
  email?: string;
  clientId: string;
  typeId: string;
  fiscalYearStart: number;
  pricingOverride: IPricingOverride;
  isActive: boolean;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type DueItemType = "declaration" | "balance";
export type DueItemStatus = "pending" | "ready" | "invoiced" | "paid" | "overdue";

export interface IDueItem {
  _id: string;
  companyId: string;
  clientId: string;
  type: DueItemType;
  label: string;
  dueDate: Date;
  amount: number;
  status: DueItemStatus;
  invoiceId?: string;
  year: number;
  month?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "cancelled";

export interface IInvoiceItem {
  dueItemId: string;
  label: string;
  amount: number;
}

export interface IInvoice {
  _id: string;
  invoiceNumber: string;
  clientId: string;
  companyId: string;
  items: IInvoiceItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  status: InvoiceStatus;
  issuedAt: Date;
  dueAt: Date;
  paidAt?: Date;
  sentAt?: Date;
  notes?: string;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentMethod = "cash" | "bank_transfer" | "check" | "other";

export interface IPayment {
  _id: string;
  invoiceId: string;
  clientId: string;
  companyId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: Date;
  notes?: string;
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type DocNodeType = "folder" | "file";

export interface IDocument {
  _id: string;
  name: string;
  type: DocNodeType;
  companyId: string;
  clientId: string;
  parentId?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
  uploadedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface ITaskComment {
  _id?: string;
  userId: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITask {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedTo: string[];
  companyId?: string;
  clientId?: string;
  dueDate?: Date;
  comments: ITaskComment[];
  attachments: string[];
  tags: string[];
  estimatedHours?: number;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CalendarEvent {
  id: string;
  type: "due_item" | "task";
  title: string;
  date: Date;
  status: string;
  priority?: string;
  color: string;
  companyId?: string;
  clientId?: string;
  companyName?: string;
  clientName?: string;
  metadata: Record<string, unknown>;
}

export type AIDocumentType = "report" | "invoice" | "quote" | "contract" | "letter" | "custom";
export type AIRequestStatus = "pending" | "generated" | "compiled" | "failed" | "saved";

export interface IAIRequest {
  _id: string;
  userId: string;
  companyId?: string;
  documentType: AIDocumentType;
  prompt: string;
  latexOutput?: string;
  pdfDocumentId?: string;
  status: AIRequestStatus;
  provider: string;
  model: string;
  tokensUsed?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AuditAction =
  | "user.create"
  | "user.update"
  | "user.delete"
  | "user.login"
  | "user.logout"
  | "client.create"
  | "client.update"
  | "client.delete"
  | "company.create"
  | "company.update"
  | "company.delete"
  | "type.create"
  | "type.update"
  | "type.delete"
  | "invoice.create"
  | "invoice.send"
  | "invoice.cancel"
  | "payment.record"
  | "document.upload"
  | "document.download"
  | "document.delete"
  | "ai.generate"
  | "ai.compile"
  | "pricing.override";

export interface IAuditLog {
  _id: string;
  userId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface INotification {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  resourceType?: string;
  resourceId?: string;
  isRead: boolean;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }

    interface Locals {
      resourceId?: string;
      auditDetails?: Record<string, unknown>;
      /** Set by handlers when req.user is not available (e.g. login). */
      auditUserId?: string;
      auditUserEmail?: string;
      auditUserRole?: string;
    }
  }
}

export {};
