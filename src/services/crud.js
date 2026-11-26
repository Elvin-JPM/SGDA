import { api } from '@/lib/api'
import { AppError } from '@/lib/errors'

/**
 * Endpoints CRUD de una tabla, según la convención de supabase/endpoints.sql:
 *
 *   recurso('fuente', 'id_fuente')
 *     .listar()                 → api_fuente_listar()                       SELECT
 *     .crear({ nombre })        → api_fuente_crear(p_nombre)                INSERT … RETURNING id
 *     .actualizar(3, { … })     → api_fuente_actualizar(p_id_fuente, …)     UPDATE … RETURNING id
 *     .eliminar(3)              → api_fuente_eliminar(p_id_fuente)          DELETE … RETURNING id
 *
 * Los campos del formulario se envían como parámetros con prefijo p_.
 */
export function recurso(tabla, pk) {
  const parametros = (valores) => Object.fromEntries(Object.entries(valores).map(([k, v]) => [`p_${k}`, v]))
  const exigirId = (id) => {
    if (id == null) throw new AppError('El registro ya no existe. Puede que otra persona lo haya eliminado.')
    return id
  }

  return {
    listar: (filtros = {}) => api(`api_${tabla}_listar`, filtros),
    crear: async (valores) => exigirId(await api(`api_${tabla}_crear`, parametros(valores))),
    actualizar: async (id, valores) => exigirId(await api(`api_${tabla}_actualizar`, { [`p_${pk}`]: id, ...parametros(valores) })),
    eliminar: async (id) => exigirId(await api(`api_${tabla}_eliminar`, { [`p_${pk}`]: id })),
  }
}

// Tablas con CRUD simple
export const roles = recurso('rol', 'id_rol')
export const tiposIncidente = recurso('tipo_incidente', 'id_tipo_incidente')
export const prioridades = recurso('prioridad', 'id_prioridad')
export const estadosIncidente = recurso('estado_incidente', 'id_estado')
export const mediosTransporte = recurso('medio_transporte', 'id_medio_transporte')
export const fuentes = recurso('fuente', 'id_fuente')
export const depositos = recurso('deposito', 'id_deposito')
export const sectores = recurso('sector', 'id_sector')
export const localidades = recurso('localidad', 'id_localidad')
export const horarios = recurso('horario_suministro', 'id_horario')
export const ingresos = recurso('ingreso_agua', 'id_ingreso')
export const traslados = recurso('traslado_interno', 'id_traslado')
export const distribuciones = recurso('distribucion', 'id_distribucion')
export const incidentes = recurso('incidente', 'id_incidente')
