import { api } from '@/lib/api'

/** Estado de cada depósito con su balance acumulado (vista v_deposito_estado). */
export const listarEstadoDepositos = () => api('api_deposito_estado')

/**
 * Sectores con su responsable, localidades y horarios. Son tres endpoints
 * (sectores con LEFT JOIN a usuario, localidades y horarios) que aquí solo se
 * agrupan por id_sector para mostrarlos juntos.
 */
export async function listarSectoresDetalle() {
  const [sectores, localidades, horarios] = await Promise.all([
    api('api_sector_listar'),
    api('api_localidad_listar'),
    api('api_horario_suministro_listar'),
  ])
  return sectores.map((s) => ({
    ...s,
    localidades: localidades.filter((l) => l.id_sector === s.id_sector),
    horarios: horarios.filter((h) => h.id_sector === s.id_sector),
  }))
}

/** Resumen por sector (vista v_resumen_sector). */
export const resumenSectores = () => api('api_sector_resumen')

/** Resumen por fuente (vista v_resumen_fuente). */
export const resumenFuentes = () => api('api_fuente_resumen')

/** Horarios con el nombre del sector. */
export const listarHorarios = () => api('api_horario_suministro_listar')
