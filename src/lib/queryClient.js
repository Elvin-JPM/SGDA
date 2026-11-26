import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Los errores de validación/permisos no se arreglan reintentando
      retry: (intentos, error) => !error?.code && intentos < 2,
    },
  },
})

/**
 * Qué consultas (queryKey) dependen de cada tabla. Cuando una tabla cambia
 * (por una mutación propia o por un aviso de Realtime) se vuelven a pedir
 * esos datos a los endpoints.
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
