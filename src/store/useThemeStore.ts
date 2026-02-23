import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggle: () => void
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },
      toggle: () => {
        set((s) => {
          const next = s.theme === 'light' ? 'dark' : 'light'
          applyTheme(next)
          return { theme: next }
        })
      },
    }),
    { name: 'sgcf-theme' }
  )
)

// Apply on load (before React mounts)
if (typeof document !== 'undefined') {
  try {
    const stored = localStorage.getItem('sgcf-theme')
    const parsed = stored ? (JSON.parse(stored) as { state?: { theme?: Theme } })?.state?.theme : null
    applyTheme(parsed === 'dark' ? 'dark' : 'light')
  } catch {
    applyTheme('light')
  }
}
