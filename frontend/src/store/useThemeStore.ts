import { create } from 'zustand'

export type ThemePreference = 'light' | 'dark' | 'system'

function readStored(): ThemePreference {
  const v = localStorage.getItem('sgcf-theme')
  if (v === 'light' || v === 'dark' || v === 'system') {
    return v
  }
  return 'system'
}

export function applyThemePreference(pref: ThemePreference): void {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const dark = pref === 'dark' || (pref === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', dark)
}

interface ThemeState {
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
  toggleLightDark: () => void
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: typeof document !== 'undefined' ? readStored() : 'system',

  setPreference: (preference) => {
    localStorage.setItem('sgcf-theme', preference)
    applyThemePreference(preference)
    set({ preference })
  },

  toggleLightDark: () => {
    const isDark = document.documentElement.classList.contains('dark')
    const next: ThemePreference = isDark ? 'light' : 'dark'
    localStorage.setItem('sgcf-theme', next)
    applyThemePreference(next)
    set({ preference: next })
  },
}))

if (typeof window !== 'undefined') {
  applyThemePreference(readStored())
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    const v = localStorage.getItem('sgcf-theme') || 'system'
    if (v === 'system') {
      applyThemePreference('system')
    }
  })
}
