import { api } from '@/lib/api'

/*
 * Dashboard: cada gráfico es un endpoint que ya devuelve los datos agregados
 * (SUM, COUNT, GROUP BY) para el rango de fechas. null = sin límite.
 */
const rango = ({ desde, hasta }) => ({ p_desde: desde, p_hasta: hasta })

/** Indicadores del periodo. */
export const obtenerKpis = async (r) => (await api('api_dashboard_kpis', rango(r)))[0] ?? null

/** Totales por día (vista v_movimiento_diario). */
export const movimientoDiario = (r) => api('api_dashboard_movimiento_diario', rango(r))

/** [{ nombre, cantidad, total }] ordenado de mayor a menor volumen. */
export const ingresosPorFuente = (r) => api('api_dashboard_ingresos_por_fuente', rango(r))
export const distribucionPorSector = (r) => api('api_dashboard_distribucion_por_sector', rango(r))

/** [{ nombre, total }] cantidad de incidentes por tipo. */
export const incidentesPorTipo = (r) => api('api_dashboard_incidentes_por_tipo', rango(r))

/** Sectores que reciben agua el día indicado (1 = lunes … 7 = domingo). */
export const suministroDelDia = (dia) => api('api_dashboard_suministro_del_dia', { p_dia: dia })

export { incidentesAbiertos } from './incidentes'
