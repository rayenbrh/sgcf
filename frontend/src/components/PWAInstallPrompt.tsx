import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

const DISMISS_KEY = 'sgcf-pwa-install-dismissed'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PWAInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY) === '1') {
      return
    }
    const handler = (e: Event): void => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const dismiss = (): void => {
    localStorage.setItem(DISMISS_KEY, '1')
    setVisible(false)
  }

  const install = async (): Promise<void> => {
    if (!deferred) {
      return
    }
    await deferred.prompt()
    await deferred.userChoice
    setVisible(false)
    setDeferred(null)
  }

  if (!visible || !deferred) {
    return null
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] flex items-center justify-between gap-3 border-t border-border bg-app-surface px-4 py-3 shadow-lg md:left-auto md:right-4 md:bottom-4 md:max-w-md md:rounded-lg">
      <p className="text-sm text-content-primary">Installer l&apos;application pour un accès rapide</p>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => void install()}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-content-inverse min-h-[44px] min-w-[44px]"
        >
          Installer
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="rounded-md p-2 text-content-muted hover:bg-app-hover min-h-[44px] min-w-[44px]"
          aria-label="Fermer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
