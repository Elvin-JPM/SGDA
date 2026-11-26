import { toAppError } from './errors'
import { supabaseKey, supabaseUrl } from './supabase'

/**
 * Cliente de la API de la base de datos.
 *
 * La app nunca consulta las tablas directamente: cada operación es una
 * petición HTTP a un endpoint. Cada endpoint es una función SQL definida en
 * supabase/endpoints.sql, que Supabase publica en:
 *
 *   POST {VITE_SUPABASE_URL}/rest/v1/rpc/{nombre_del_endpoint}
 *   body: { "p_parametro": valor, ... }
 *
 * Ejemplo:
 *   await api('api_ingreso_agua_listar', { p_desde: '2026-10-01', p_limite: 10 })
 */
export async function api(endpoint, parametros = {}) {
  let respuesta
  try {
    respuesta = await fetch(`${supabaseUrl}/rest/v1/rpc/${endpoint}`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      // Los campos vacíos del formulario ('' o undefined) se envían como NULL
      body: JSON.stringify(parametros, (_clave, valor) => (valor === '' || valor === undefined ? null : valor)),
    })
  } catch (error) {
    throw toAppError(error) // sin conexión, URL incorrecta…
  }

  const texto = await respuesta.text()
  let datos = null
  if (texto) {
    try {
      datos = JSON.parse(texto)
    } catch {
      datos = texto
    }
  }

  // PostgREST devuelve los errores de PostgreSQL como { code, message, details, hint }
  if (!respuesta.ok) {
    throw toAppError(datos && typeof datos === 'object' ? datos : { message: `Error ${respuesta.status} al llamar a ${endpoint}` })
  }
  return datos
}

/**
 * Endpoint de lista paginada: agrega orden y página, y separa el total.
 * tabla = { page, pageSize, sortKey, asc } (hook useTableState).
 */
export async function apiPaginada(endpoint, parametros, { page, pageSize, sortKey, asc }) {
  const pedir = (limite, desplazamiento) =>
    api(endpoint, { ...parametros, p_orden: sortKey, p_ascendente: asc, p_limite: limite, p_desplazamiento: desplazamiento })

  const filas = (await pedir(pageSize, (page - 1) * pageSize)) ?? []
  if (filas.length || page === 1) return { rows: filas, total: filas[0]?.total_filas ?? 0 }

  // Página vacía (por ejemplo, tras eliminar el último registro de la última
  // página): se consulta el total para que la paginación vuelva atrás.
  const primera = (await pedir(1, 0)) ?? []
  return { rows: [], total: primera[0]?.total_filas ?? 0 }
}

/** Valor de un <select> numérico ('' o null → null; '3' → 3). */
export const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v))
