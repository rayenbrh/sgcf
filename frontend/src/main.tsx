import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './app/App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { PWAInstallPrompt } from './components/PWAInstallPrompt'
import './index.css'

registerSW({ immediate: true })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
        <PWAInstallPrompt />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
