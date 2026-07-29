import React from 'react'
import ReactDOM from 'react-dom/client'
import Options from './Options'
import ErrorBoundary from '../components/ErrorBoundary'
import { initTheme, watchSystemTheme } from '../lib/theme'
import '../styles/index.css'

initTheme()
chrome.storage.local.get(['settings'], (result) => {
  if (!chrome.runtime.lastError) {
    watchSystemTheme(result.settings?.darkMode || 'system')
  }
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Options />
    </ErrorBoundary>
  </React.StrictMode>,
)
