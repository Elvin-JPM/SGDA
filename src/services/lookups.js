import { api } from '@/lib/api'

/**
 * Catálogos y listas pequeñas que se usan en filtros y formularios
 * (se guardan en caché con useLookup). Cada uno es un endpoint api_<tabla>_listar.
 */
export const lookups = {
  rol: () => api('api_rol_listar'),
  tipo_incidente: () => api('api_tipo_incidente_listar'),
  prioridad: () => api('api_prioridad_listar'),
  estado_incidente: () => api('api_estado_incidente_listar'),
  medio_transporte: () => api('api_medio_transporte_listar'),
  fuente: () => api('api_fuente_listar'),
  deposito: () => api('api_deposito_listar'),
  sector: () => api('api_sector_listar'),
  usuario: () => api('api_usuario_listar'),
  horario_suministro: () => api('api_horario_suministro_listar'),
}
