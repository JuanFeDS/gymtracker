import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './root.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'
import { initErrorReporting } from './services/errorReporting.ts'
import { listenNativeTaps } from './services/nativePush.ts'
import { registerServiceWorker } from './services/serviceWorker.ts'

initErrorReporting()
registerServiceWorker()
listenNativeTaps()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
