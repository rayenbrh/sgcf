import { type ReactNode } from 'react'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { ToastContainer } from '@/components/ui/Toast'
import { useToastStore } from '@/store/useToastStore'
import { useSidebar } from '@/hooks/useSidebar'

export function AppShell({ children }: { children?: ReactNode }) {
  const toasts = useToastStore((s) => s.toasts)
  const removeToast = useToastStore((s) => s.remove)
  const sidebar = useSidebar()

  return (
    <div className="flex min-h-screen w-full bg-mesh">
      <Sidebar state={sidebar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenSidebar={sidebar.open} />
        <main className="main-scroll flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </div>
  )
}
