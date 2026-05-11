import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'

export interface NavBadgeCounts {
  overdueDue: number
  urgentTasks: number
}

export function useNavBadges(): NavBadgeCounts {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const role = useAuthStore((s) => s.user?.role)
  const [counts, setCounts] = useState<NavBadgeCounts>({ overdueDue: 0, urgentTasks: 0 })

  useEffect(() => {
    if (!isAuthenticated) {
      return
    }
    let cancelled = false
    void (async () => {
      let overdueDue = 0
      let urgentTasks = 0
      try {
        const dueRes = await api.get<{ overdue: number }>('/due-items/summary')
        if (dueRes.success && dueRes.data) {
          overdueDue = dueRes.data.overdue
        }
      } catch {
        overdueDue = 0
      }
      if (role !== 'client') {
        try {
          const taskRes = await api.get<{ overdue: number }>('/tasks/stats')
          if (taskRes.success && taskRes.data) {
            urgentTasks = taskRes.data.overdue
          }
        } catch {
          urgentTasks = 0
        }
      }
      if (!cancelled) {
        setCounts({ overdueDue, urgentTasks })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, role])

  return counts
}
