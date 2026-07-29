import React from 'react'
import ReactDOM from 'react-dom/client'
import Popup from './Popup'
import ErrorBoundary from '../components/ErrorBoundary'
import { initTheme } from '../lib/theme'
import '../styles/index.css'

initTheme()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Popup />
    </ErrorBoundary>
  </React.StrictMode>,
)
