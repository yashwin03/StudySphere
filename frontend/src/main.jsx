import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { applyPalette, getStoredPalette } from './components/glass/palette'

// Apply the saved background palette before the first paint.
applyPalette(getStoredPalette())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
