import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './google-fonts-local.css'
import './fonts.css'
import './app.css'
import './page.css'

const rootEl = document.getElementById('root')
if (rootEl === null) throw new Error('#root not found')

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
