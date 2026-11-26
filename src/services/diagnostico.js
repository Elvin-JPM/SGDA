import { api } from '@/lib/api'
import { supabase } from '@/lib/supabase'

/** Registros, secuencias, RLS y acceso directo por tabla (catálogo del sistema). */
export const diagnosticoTablas = () => api('api_diagnostico_tablas')

/** Vistas, triggers y funciones internas que necesita la app. */
export const diagnosticoObjetos = () => api('api_diagnostico_objetos')

/** Endpoints publicados con sus parámetros y su código SQL. */
export const listarEndpoints = () => api('api_diagnostico_endpoints')

/** Comprueba que el canal de Realtime (WebSocket) se pueda abrir. */
export function probarRealtime(timeoutMs = 8000) {
  return new Promise((resolve) => {
    const canal = supabase.channel(`diagnostico-${Date.now()}`)
    const timer = setTimeout(() => {
      supabase.removeChannel(canal)
      resolve({ ok: false, estado: 'TIMED_OUT' })
    }, timeoutMs)
    canal.subscribe((estado) => {
      if (estado === 'SUBSCRIBED' || estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') {
        clearTimeout(timer)
        supabase.removeChannel(canal)
        resolve({ ok: estado === 'SUBSCRIBED', estado })
      }
    })
  })
}
