import { api, apiPaginada, num } from '@/lib/api'

const filtrosIncidente = (f) => ({
  p_buscar: f.busqueda?.trim(),
  p_id_tipo_incidente: num(f.id_tipo_incidente),
  p_id_prioridad: num(f.id_prioridad),
  p_id_estado: num(f.id_estado),
  p_ubicacion: f.ubicacion,
})

/** Todos los incidentes que cumplen los filtros (tablero Kanban): los más urgentes primero. */
export async function listarIncidentesTablero(filtros) {
  const { rows } = await apiPaginada('api_incidente_listar', filtrosIncidente(filtros), {
    page: 1,
    pageSize: 500,
    sortKey: 'prioridad',
    asc: false,
  })
  return rows
}

/** Incidentes paginados (vista de tabla). */
export const listarIncidentes = (filtros, tabla) => apiPaginada('api_incidente_listar', filtrosIncidente(filtros), tabla)

/** Pendientes y en atención, los más urgentes primero (dashboard). */
export const incidentesAbiertos = (limite = 6) =>
  api('api_incidente_listar', { p_solo_abiertos: true, p_orden: 'prioridad', p_ascendente: false, p_limite: limite })

/** Mover una tarjeta del tablero: el endpoint registra quién atiende el incidente. */
export const cambiarEstadoIncidente = (idIncidente, idEstado, idUsuario) =>
  api('api_incidente_cambiar_estado', { p_id_incidente: idIncidente, p_id_estado: idEstado, p_id_usuario: idUsuario })
