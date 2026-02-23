import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { ToastContainer } from '@/components/ui/Toast'
import { useToastStore } from '@/store/useToastStore'

export function AppShell({ children }: { children?: ReactNode }) {
  const toasts = useToastStore((s) => s.toasts)
  const removeToast = useToastStore((s) => s.remove)

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-4 bg-background dark:bg-slate-900">
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="app-container flex h-full w-full max-w-[1920px] flex-1 overflow-hidden"
      >
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-surface dark:bg-slate-800">
          <TopBar />
          <main className="flex-1 overflow-auto bg-slate-50/50 dark:bg-slate-900/50">
            {children}
          </main>
        </div>
        <ToastContainer toasts={toasts} removeToast={removeToast} />
      </motion.div>
    </div>
  )
}
