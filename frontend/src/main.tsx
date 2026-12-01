import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { ClinicProvider } from './store/ClinicContext.tsx'
import { PhienProvider } from './phien/PhienProvider.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <PhienProvider>
        <ClinicProvider>
          <App />
        </ClinicProvider>
      </PhienProvider>
    </BrowserRouter>
  </StrictMode>,
)
