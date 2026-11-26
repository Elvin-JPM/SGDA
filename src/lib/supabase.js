import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/**
 * Mensaje de error si las variables de entorno faltan o siguen con el valor
 * de ejemplo. La app muestra una pantalla de ayuda en lugar de fallar.
 */
export const supabaseConfigError = !url || !key
  ? 'Faltan las variables VITE_SUPABASE_URL y/o VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env.local.'
  : url.includes('YOUR_PROJECT_REF') || key.includes('YOUR_KEY')
    ? 'El archivo .env.local todavía tiene los valores de ejemplo. Reemplázalos con los de tu proyecto de Supabase.'
    : null

export const supabaseUrl = (url ?? '').replace(/\/+$/, '')
export const supabaseKey = key ?? ''

/**
 * Cliente de Supabase usado SOLO para Realtime (avisos en vivo por WebSocket).
 * Los datos nunca se piden con él: todas las consultas pasan por los
 * endpoints SQL mediante lib/api.js.
 */
export const supabase = createClient(url || 'http://localhost:54321', key || 'sin-clave', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  realtime: { params: { eventsPerSecond: 10 } },
})
