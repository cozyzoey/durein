import { StrictMode } from 'react'
import { Toaster } from 'react-hot-toast'
import { createRoot } from 'react-dom/client'

import { WorshipServicePage } from '@/pages/worship-service'

import { Providers } from './providers'

import './main.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <WorshipServicePage />
      <Toaster
        position="bottom-center"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#334155',
            color: '#fff',
            fontSize: '14px',
          },
          error: {
            style: {
              background: '#dc2626',
            },
          },
          success: {
            style: {
              background: '#334155',
            },
          },
        }}
      />
    </Providers>
  </StrictMode>
)
