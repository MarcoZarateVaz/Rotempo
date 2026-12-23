import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import { App } from './app/App'
import { db } from './data/db'
import { trackJobChanges } from './data/sendState'

trackJobChanges(db)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

{ const l = localStorage.getItem('look'); if (l) document.documentElement.dataset.look = l }
