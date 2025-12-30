import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { WorshipService } from '@/pages/worship-service'

import { Providers } from './providers'

import './main.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <WorshipService />
    </Providers>
  </StrictMode>
)
