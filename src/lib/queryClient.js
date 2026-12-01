import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Actualización automática: las pantallas visibles vuelven a pedir sus
      // datos a los endpoints cada 5 segundos y al volver a la pestaña, así se
      // ven los cambios que registran otras personas. Una pestaña oculta no
      // consulta, y si una petición sigue en curso no se lanza otra encima.
      // Mientras se guarda algo (por ejemplo, al mover una tarjeta del tablero)
      // se pausa, para no mostrar por un instante los datos anteriores.
      refetchInterval: () => (queryClient.isMutating() > 0 ? false : 5_000),
      refetchOnWindowFocus: true,
      // Los errores de validación/permisos no se arreglan reintentando
      retry: (intentos, error) => !error?.code && intentos < 2,
    },
  },
})

/**
 * Qué consultas (queryKey) dependen de cada tabla. Cuando una tabla cambia
 * (por una mutación propia) se vuelven a pedir esos datos a los endpoints
 * sin esperar a la actualización automática.
 */
const DEPENDENCIAS = {
  ingreso_agua: [['ingresos'], ['depositos'], ['dashboard'], ['reportes'], ['lookup', 'deposito']],
  traslado_interno: [['traslados'], ['depositos'], ['dashboard'], ['reportes'], ['lookup', 'deposito']],
  distribucion: [['distribucion'], ['depositos'], ['dashboard'], ['reportes'], ['sectores'], ['lookup', 'deposito']],
  incidente: [['incidentes'], ['dashboard'], ['depositos'], ['reportes'], ['sectores']],
  deposito: [['depositos'], ['dashboard'], ['reportes'], ['lookup', 'deposito'], ['ingresos'], ['traslados'], ['distribucion'], ['incidentes']],
  fuente: [['crud', 'fuente'], ['lookup', 'fuente'], ['reportes'], ['ingresos'], ['dashboard']],
  sector: [['sectores'], ['horarios'], ['reportes'], ['lookup', 'sector'], ['lookup', 'horario_suministro'], ['distribucion'], ['dashboard']],
  localidad: [['sectores'], ['reportes']],
  horario_suministro: [['horarios'], ['sectores'], ['dashboard'], ['lookup', 'horario_suministro']],
  usuario: [['usuarios'], ['sectores'], ['lookup', 'usuario'], ['lookup', 'sector']],
  rol: [['crud', 'rol'], ['lookup', 'rol'], ['usuarios']],
  tipo_incidente: [['crud', 'tipo_incidente'], ['lookup', 'tipo_incidente'], ['incidentes']],
  prioridad: [['crud', 'prioridad'], ['lookup', 'prioridad'], ['incidentes']],
  estado_incidente: [['crud', 'estado_incidente'], ['lookup', 'estado_incidente'], ['incidentes']],
  medio_transporte: [['crud', 'medio_transporte'], ['lookup', 'medio_transporte'], ['ingresos']],
}

export function invalidarTabla(tabla) {
  if (!tabla) return
  for (const queryKey of DEPENDENCIAS[tabla] ?? []) {
    queryClient.invalidateQueries({ queryKey })
  }
}
