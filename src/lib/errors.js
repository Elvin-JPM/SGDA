/**
 * Traduce los errores de PostgreSQL / PostgREST a mensajes claros en español.
 * Los códigos SQLSTATE vienen en error.code (ej. 23505 = valor duplicado).
 */

const CHECKS = {
  chk_deposito_capacidad: 'La capacidad máxima debe ser mayor que 0.',
  chk_deposito_cantidad: 'La cantidad actual debe estar entre 0 y la capacidad máxima del depósito.',
  chk_horario_dia: 'El día de la semana debe estar entre 1 (lunes) y 7 (domingo).',
  chk_horario_horas: 'La hora de fin debe ser posterior a la hora de inicio.',
  chk_ingreso_volumen: 'El volumen debe ser mayor que 0.',
  chk_traslado_depositos: 'El depósito de origen y el de destino deben ser distintos.',
  chk_traslado_cantidad: 'La cantidad debe ser mayor que 0.',
  chk_distribucion_horas: 'La hora de fin debe ser posterior a la hora de inicio.',
  chk_distribucion_volumen: 'El volumen debe ser mayor que 0.',
  chk_incidente_ubicacion: 'El incidente debe asociarse a un depósito o a un sector (solo a uno de los dos).',
}

const UNIQUES = {
  uq_horario: 'Ya existe un horario para ese sector, día y hora de inicio.',
  usuario_correo_key: 'Ya existe un usuario registrado con ese correo.',
  rol_nombre_key: 'Ya existe un rol con ese nombre.',
  tipo_incidente_nombre_key: 'Ya existe un tipo de incidente con ese nombre.',
  prioridad_nombre_key: 'Ya existe una prioridad con ese nombre.',
  estado_incidente_nombre_key: 'Ya existe un estado con ese nombre.',
}

const TABLAS = {
  rol: 'roles',
  usuario: 'usuarios',
  sector: 'sectores',
  localidad: 'localidades',
  horario_suministro: 'horarios de suministro',
  ingreso_agua: 'ingresos de agua',
  traslado_interno: 'traslados internos',
  distribucion: 'distribuciones',
  incidente: 'incidentes',
  deposito: 'depósitos',
  fuente: 'fuentes',
  medio_transporte: 'medios de transporte',
}

const FALTA_SETUP = 'Falta ejecutar los scripts supabase/setup_app.sql y supabase/endpoints.sql en el SQL Editor de Supabase.'

export class AppError extends Error {
  constructor(message, { code, details, hint, original } = {}) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.details = details
    this.hint = hint
    this.original = original
  }
}

function traducir(error) {
  const { code, message = '', details = '' } = error
  const constraint = /constraint "([^"]+)"/.exec(message)?.[1]

  switch (code) {
    case '23505':
      return UNIQUES[constraint] ?? `Ya existe un registro con esos datos. ${details}`.trim()
    case '23514':
      return CHECKS[constraint] ?? 'Los datos no cumplen una regla de validación de la base de datos.'
    case '23503': {
      if (/update or delete/.test(message)) {
        const tabla = /table "([^"]+)"\s*$/.exec(message)?.[1] ?? /from table "([^"]+)"/.exec(details)?.[1]
        const nombre = TABLAS[tabla] ?? 'otros registros'
        return `No se puede eliminar porque tiene ${nombre} asociados. Si ya no se usa, desactívalo en su lugar.`
      }
      return 'El registro relacionado que seleccionaste no existe.'
    }
    case '23502': {
      const col = /column "([^"]+)"/.exec(message)?.[1]
      return `Falta un dato obligatorio${col ? ` (${col})` : ''}.`
    }
    case '22001':
      return 'Uno de los textos supera la longitud máxima permitida.'
    case '22P02':
    case '22007':
    case '22008':
      return 'Uno de los valores tiene un formato inválido.'
    case 'P0001':
      return message // mensajes propios de los triggers/funciones (ya en español)
    case '42501':
      return `Permiso denegado por la base de datos. ${FALTA_SETUP}`
    case 'PGRST202':
      return `No se encontró el endpoint en la base de datos. ${FALTA_SETUP}`
    case 'PGRST205':
    case '42P01':
    case '42883':
      return `No se encontró un objeto de la base de datos. ${FALTA_SETUP}`
    case 'PGRST116':
      return 'No se encontró el registro solicitado.'
    case 'PGRST301':
    case 'PGRST302':
      return 'La clave de Supabase no es válida. Revisa VITE_SUPABASE_PUBLISHABLE_KEY.'
    default:
      break
  }

  if (/Failed to fetch|NetworkError|fetch failed|Load failed/i.test(message)) {
    return 'No se pudo conectar con Supabase. Revisa tu conexión a internet y la URL del proyecto.'
  }
  if (/Invalid API key/i.test(message)) {
    return 'La clave de Supabase no es válida. Revisa VITE_SUPABASE_PUBLISHABLE_KEY.'
  }
  return message || 'Ocurrió un error inesperado.'
}

/** Convierte cualquier error (respuesta de PostgREST, Error, string) en AppError. */
export function toAppError(error) {
  if (error instanceof AppError) return error
  if (!error) return new AppError('Ocurrió un error inesperado.')
  if (typeof error === 'string') return new AppError(error)
  return new AppError(traducir(error), {
    code: error.code,
    details: error.details,
    hint: error.hint,
    original: error,
  })
}

/** Mensaje legible para mostrar en la interfaz. */
export function errorMessage(error) {
  return toAppError(error).message
}

/** ¿El error indica que falta ejecutar el script de configuración? */
export function esFaltaSetup(error) {
  const code = error?.code ?? error?.original?.code
  return ['PGRST202', 'PGRST205', '42P01', '42883'].includes(code)
}
