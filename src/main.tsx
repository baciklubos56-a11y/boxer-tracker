import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { AppDataProvider } from './state/AppData'
import { ErrorBoundary } from './components/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <AppDataProvider>
        {/* Hash routing: GitHub Pages has no server-side rewrites, so deep links and reloads just work. */}
        <HashRouter>
          <App />
        </HashRouter>
      </AppDataProvider>
    </ErrorBoundary>
  </StrictMode>,
)
