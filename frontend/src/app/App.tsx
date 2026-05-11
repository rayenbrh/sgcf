import { Suspense, lazy, useEffect, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AppLayout } from '@/components/layout'
import { LoginPage } from '@/features/auth/LoginPage'
import { AccessDeniedPage } from '@/features/auth/AccessDeniedPage'
import { NotFoundPage } from '@/features/misc/NotFoundPage'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorBoundary } from '@/components/ErrorBoundary'

const DashboardPage = lazy(async () => {
  const m = await import('@/features/dashboard/DashboardPage')
  return { default: m.DashboardPage }
})
const ClientsListPage = lazy(async () => {
  const m = await import('@/features/clients/ClientsListPage')
  return { default: m.ClientsListPage }
})
const ClientDetailPage = lazy(async () => {
  const m = await import('@/features/clients/ClientDetailPage')
  return { default: m.ClientDetailPage }
})
const CompanyDetailPage = lazy(async () => {
  const m = await import('@/features/companies/CompanyDetailPage')
  return { default: m.CompanyDetailPage }
})
const CompanyPricingPage = lazy(async () => {
  const m = await import('@/features/companies/CompanyPricingPage')
  return { default: m.CompanyPricingPage }
})
const AdminUsersPage = lazy(async () => {
  const m = await import('@/features/admin/AdminUsersPage')
  return { default: m.AdminUsersPage }
})
const AdminTypesListPage = lazy(async () => {
  const m = await import('@/features/admin/AdminTypesListPage')
  return { default: m.AdminTypesListPage }
})
const AdminTypeNewPage = lazy(async () => {
  const m = await import('@/features/admin/AdminTypeNewPage')
  return { default: m.AdminTypeNewPage }
})
const AdminTypeDetailPage = lazy(async () => {
  const m = await import('@/features/admin/AdminTypeDetailPage')
  return { default: m.AdminTypeDetailPage }
})
const DueItemsPage = lazy(async () => {
  const m = await import('@/features/due-items/DueItemsPage')
  return { default: m.DueItemsPage }
})
const InvoicesListPage = lazy(async () => {
  const m = await import('@/features/invoices/InvoicesListPage')
  return { default: m.InvoicesListPage }
})
const InvoiceDetailPage = lazy(async () => {
  const m = await import('@/features/invoices/InvoiceDetailPage')
  return { default: m.InvoiceDetailPage }
})
const PaymentsPage = lazy(async () => {
  const m = await import('@/features/invoices/PaymentsPage')
  return { default: m.PaymentsPage }
})
const DocumentsPage = lazy(async () => {
  const m = await import('@/features/documents/DocumentsPage')
  return { default: m.DocumentsPage }
})
const TasksPage = lazy(async () => {
  const m = await import('@/features/tasks/TasksPage')
  return { default: m.TasksPage }
})
const CalendarPage = lazy(async () => {
  const m = await import('@/features/calendar/CalendarPage')
  return { default: m.CalendarPage }
})
const EmailPage = lazy(async () => {
  const m = await import('@/features/email/EmailPage')
  return { default: m.EmailPage }
})
const AIStudioPage = lazy(async () => {
  const m = await import('@/features/ai-studio/AIStudioPage')
  return { default: m.AIStudioPage }
})
const SettingsPage = lazy(async () => {
  const m = await import('@/features/settings/SettingsPage')
  return { default: m.SettingsPage }
})
const AdminAuditPage = lazy(async () => {
  const m = await import('@/features/admin/AdminAuditPage')
  return { default: m.AdminAuditPage }
})
const NotificationsPage = lazy(async () => {
  const m = await import('@/features/notifications/NotificationsPage')
  return { default: m.NotificationsPage }
})

function PageBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary>{children}</ErrorBoundary>
}

function PageFallback() {
  return (
    <div className="space-y-4 p-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

function AuthBootstrap({ children }: { children: ReactNode }) {
  const initializeAuth = useAuthStore((s) => s.initializeAuth)
  const isLoading = useAuthStore((s) => s.isLoading)

  useEffect(() => {
    void initializeAuth()
  }, [initializeAuth])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-content-muted">Chargement...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}

export default function App() {
  return (
    <AuthBootstrap>
      <Suspense fallback={<PageFallback />}>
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
            <Route
              path="dashboard"
              element={
                <PageBoundary>
                  <DashboardPage />
                </PageBoundary>
              }
            />
            <Route
              path="clients"
              element={
                <PageBoundary>
                  <ClientsListPage />
                </PageBoundary>
              }
            />
            <Route
              path="clients/:clientId"
              element={
                <PageBoundary>
                  <ClientDetailPage />
                </PageBoundary>
              }
            />
            <Route
              path="companies/:companyId"
              element={
                <PageBoundary>
                  <CompanyDetailPage />
                </PageBoundary>
              }
            />
            <Route
              path="companies/:companyId/pricing"
              element={
                <PageBoundary>
                  <CompanyPricingPage />
                </PageBoundary>
              }
            />
            <Route
              path="admin/users"
              element={
                <PageBoundary>
                  <AdminUsersPage />
                </PageBoundary>
              }
            />
            <Route
              path="admin/audit"
              element={
                <PageBoundary>
                  <AdminAuditPage />
                </PageBoundary>
              }
            />
            <Route
              path="admin/types"
              element={
                <PageBoundary>
                  <AdminTypesListPage />
                </PageBoundary>
              }
            />
            <Route
              path="admin/types/new"
              element={
                <PageBoundary>
                  <AdminTypeNewPage />
                </PageBoundary>
              }
            />
            <Route
              path="admin/types/:typeId"
              element={
                <PageBoundary>
                  <AdminTypeDetailPage />
                </PageBoundary>
              }
            />
            <Route
              path="due-items"
              element={
                <PageBoundary>
                  <DueItemsPage />
                </PageBoundary>
              }
            />
            <Route
              path="invoices"
              element={
                <PageBoundary>
                  <InvoicesListPage />
                </PageBoundary>
              }
            />
            <Route
              path="invoices/:invoiceId"
              element={
                <PageBoundary>
                  <InvoiceDetailPage />
                </PageBoundary>
              }
            />
            <Route
              path="payments"
              element={
                <PageBoundary>
                  <PaymentsPage />
                </PageBoundary>
              }
            />
            <Route
              path="documents"
              element={
                <PageBoundary>
                  <DocumentsPage />
                </PageBoundary>
              }
            />
            <Route
              path="tasks"
              element={
                <PageBoundary>
                  <TasksPage />
                </PageBoundary>
              }
            />
            <Route
              path="calendar"
              element={
                <PageBoundary>
                  <CalendarPage />
                </PageBoundary>
              }
            />
            <Route
              path="email"
              element={
                <PageBoundary>
                  <EmailPage />
                </PageBoundary>
              }
            />
            <Route
              path="ai-studio"
              element={
                <PageBoundary>
                  <AIStudioPage />
                </PageBoundary>
              }
            />
            <Route
              path="notifications"
              element={
                <PageBoundary>
                  <NotificationsPage />
                </PageBoundary>
              }
            />
            <Route
              path="settings"
              element={
                <PageBoundary>
                  <SettingsPage />
                </PageBoundary>
              }
            />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AuthBootstrap>
  )
}
