import { useCallback, useEffect, useState } from 'react'

const STORAGE_COLLAPSE = 'sgcf-sidebar-collapsed'

export interface SidebarState {
  isOpen: boolean
  isCollapsed: boolean
  open: () => void
  close: () => void
  toggle: () => void
  toggleCollapse: () => void
}

export function useSidebar(): SidebarState {
  const [isOpen, setIsOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window === 'undefined') {
      return false
    }
    return window.localStorage.getItem(STORAGE_COLLAPSE) === '1'
  })

  useEffect(() => {
    window.localStorage.setItem(STORAGE_COLLAPSE, isCollapsed ? '1' : '0')
  }, [isCollapsed])

  const open = useCallback(() => {
    setIsOpen(true)
  }, [])
  const close = useCallback(() => {
    setIsOpen(false)
  }, [])
  const toggle = useCallback(() => {
    setIsOpen((o) => !o)
  }, [])
  const toggleCollapse = useCallback(() => {
    setIsCollapsed((c) => !c)
  }, [])

  return { isOpen, isCollapsed, open, close, toggle, toggleCollapse }
}
