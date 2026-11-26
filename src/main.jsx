import '@fontsource-variable/inter'
import './index.css'

import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from '@/auth/AuthProvider'
import { Notificaciones } from '@/components/layout/Notificaciones'
import { queryClient } from '@/lib/queryClient'
import App from './App'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
        <Notificaciones />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
