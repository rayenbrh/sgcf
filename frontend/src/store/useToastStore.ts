import { create } from 'zustand'
import type { ToastItem, ToastType } from '@/components/ui/Toast'

interface ToastState {
  toasts: ToastItem[]
  add: (type: ToastType, message: string) => void
  remove: (id: string) => void
}

let idCounter = 0
export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  add: (type, message) => {
    const id = `toast-${++idCounter}`
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }))
    return id
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export function toast(type: ToastType, message: string) {
  return useToastStore.getState().add(type, message)
}
