import { Routes, Route, Navigate } from 'react-router-dom'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppLayout } from '@/components/layout'
import { LoginPage } from '@/features/auth/LoginPage'
import { AccessDeniedPage } from '@/features/auth/AccessDeniedPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ClientsListPage } from '@/features/clients/ClientsListPage'
import { ClientDetailPage } from '@/features/clients/ClientDetailPage'
import { CompanyDetailPage } from '@/features/companies/CompanyDetailPage'
import { CompanyPricingPage } from '@/features/companies/CompanyPricingPage'
import { AdminUsersPage } from '@/features/admin/AdminUsersPage'
import { AdminTypesListPage } from '@/features/admin/AdminTypesListPage'
import { AdminTypeNewPage } from '@/features/admin/AdminTypeNewPage'
import { AdminTypeDetailPage } from '@/features/admin/AdminTypeDetailPage'
import { DueItemsPage } from '@/features/due-items/DueItemsPage'
import { InvoicesListPage } from '@/features/invoices/InvoicesListPage'
import { InvoiceDetailPage } from '@/features/invoices/InvoiceDetailPage'
import { PaymentsPage } from '@/features/invoices/PaymentsPage'
import { DocumentsPage } from '@/features/documents/DocumentsPage'
import { TasksPage } from '@/features/tasks/TasksPage'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { EmailPage } from '@/features/email/EmailPage'
import { AIStudioPage } from '@/features/ai-studio/AIStudioPage'
import { SettingsPage } from '@/features/settings/SettingsPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/access-denied" element={<AccessDeniedPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="clients" element={<ClientsListPage />} />
        <Route path="clients/:clientId" element={<ClientDetailPage />} />
        <Route path="companies/:companyId" element={<CompanyDetailPage />} />
        <Route path="companies/:companyId/pricing" element={<CompanyPricingPage />} />
        <Route path="admin/users" element={<AdminUsersPage />} />
        <Route path="admin/types" element={<AdminTypesListPage />} />
        <Route path="admin/types/new" element={<AdminTypeNewPage />} />
        <Route path="admin/types/:typeId" element={<AdminTypeDetailPage />} />
        <Route path="due-items" element={<DueItemsPage />} />
        <Route path="invoices" element={<InvoicesListPage />} />
        <Route path="invoices/:invoiceId" element={<InvoiceDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="email" element={<EmailPage />} />
        <Route path="ai-studio" element={<AIStudioPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
