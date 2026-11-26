import { api, apiPaginada, num } from '@/lib/api'

/*
 * Movimientos de agua: ingresos, traslados internos y distribución.
 * Los JOIN, filtros, orden y paginación se resuelven en los endpoints SQL.
 * El stock de los depósitos lo actualizan los triggers de la base de datos.
 * Las operaciones de crear / editar / eliminar están en services/crud.js.
 */

const LIMITE_EXPORTACION = 5000
const TODO = { page: 1, pageSize: LIMITE_EXPORTACION }

// ─────────────────────────────── Ingresos de agua ───────────────────────────────

const filtrosIngreso = (f) => ({
  p_desde: f.desde,
  p_hasta: f.hasta,
  p_id_fuente: num(f.id_fuente),
  p_id_deposito: num(f.id_deposito),
  p_id_medio_transporte: num(f.id_medio_transporte),
})

export const listarIngresos = (filtros, tabla) => apiPaginada('api_ingreso_agua_listar', filtrosIngreso(filtros), tabla)

export const exportarIngresos = async (filtros) =>
  (await apiPaginada('api_ingreso_agua_listar', filtrosIngreso(filtros), { ...TODO, sortKey: 'fecha_hora', asc: false })).rows

export const resumenIngresos = async (filtros) => (await api('api_ingreso_agua_resumen', filtrosIngreso(filtros)))[0]

// ─────────────────────────────── Traslados internos ───────────────────────────────

const filtrosTraslado = (f) => ({
  p_desde: f.desde,
  p_hasta: f.hasta,
  p_id_deposito_origen: num(f.id_deposito_origen),
  p_id_deposito_destino: num(f.id_deposito_destino),
})

export const listarTraslados = (filtros, tabla) => apiPaginada('api_traslado_interno_listar', filtrosTraslado(filtros), tabla)

export const exportarTraslados = async (filtros) =>
  (await apiPaginada('api_traslado_interno_listar', filtrosTraslado(filtros), { ...TODO, sortKey: 'fecha_hora', asc: false })).rows

export const resumenTraslados = async (filtros) => (await api('api_traslado_interno_resumen', filtrosTraslado(filtros)))[0]

// ─────────────────────────────── Distribución ───────────────────────────────

const filtrosDistribucion = (f) => ({
  p_desde: f.desde,
  p_hasta: f.hasta,
  p_id_sector: num(f.id_sector),
  p_id_deposito: num(f.id_deposito),
})

export const listarDistribuciones = (filtros, tabla) => apiPaginada('api_distribucion_listar', filtrosDistribucion(filtros), tabla)

export const exportarDistribuciones = async (filtros) =>
  (await apiPaginada('api_distribucion_listar', filtrosDistribucion(filtros), { ...TODO, sortKey: 'fecha', asc: false })).rows

export const resumenDistribuciones = async (filtros) => (await api('api_distribucion_resumen', filtrosDistribucion(filtros)))[0]

// ─────────────────────── Últimos movimientos de un depósito ───────────────────────

/** Ingresos, traslados y distribuciones de un depósito (UNION ALL en el endpoint). */
export const movimientosDeDeposito = (idDeposito, limite = 15) =>
  api('api_deposito_movimientos', { p_id_deposito: idDeposito, p_limite: limite })
