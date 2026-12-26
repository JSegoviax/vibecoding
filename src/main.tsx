import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App'
import { normalizePath } from './config/seo'
import './index.css'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// Pages in config/seo.ts arrive as finished HTML; everything else starts empty
if (root.dataset.prerendered === normalizePath(window.location.pathname)) {
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
