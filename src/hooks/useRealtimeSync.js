import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { invalidarTabla } from '@/lib/queryClient'

/**
 * Avisos en vivo. El trigger trg_notificar_cambio (supabase/endpoints.sql)
 * envía por el canal "sgda-cambios" qué tabla cambió; al recibirlo, la app
 * vuelve a pedir esos datos a los endpoints. Así, si otra persona registra un
 * ingreso, el nivel de los depósitos se actualiza solo en todas las pantallas.
 * El mensaje no trae los datos: siempre se leen a través de los endpoints.
 */
export function useRealtimeSync(usuario) {
  const [estado, setEstado] = useState('CONNECTING')
  const idUsuario = usuario?.id_usuario

  useEffect(() => {
    if (!idUsuario) return
    const canal = supabase
      .channel('sgda-cambios')
      .on('broadcast', { event: 'cambio' }, ({ payload }) => {
        invalidarTabla(payload?.tabla)
        // Avisar de incidentes nuevos reportados por otras personas
        if (payload?.tabla === 'incidente' && payload.operacion === 'INSERT' && payload.id_usuario !== idUsuario) {
          toast.warning('Nuevo incidente reportado', { description: payload.descripcion })
        }
      })
      .subscribe((status) => setEstado(status))

    return () => {
      supabase.removeChannel(canal)
    }
  }, [idUsuario])

  return estado
}
