import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { isPreview } from './api'
import App from './App'
import './index.css'
import { AppProvider, ThemeProvider } from './state'

const Router = isPreview ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AppProvider>
          <Router>
            <App />
          </Router>
        </AppProvider>
      </ThemeProvider>
    </MotionConfig>
  </StrictMode>,
)
