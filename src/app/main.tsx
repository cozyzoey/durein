import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { WorshipServicePage } from '@/pages/worship-service'

import { Providers } from './providers'

import './main.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <WorshipServicePage />
    </Providers>
  </StrictMode>
)
