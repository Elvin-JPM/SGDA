import { ROL } from '@/lib/constants'

/**
 * Permisos por rol, basados en la descripción de cada rol:
 *  - Administrador: gestiona fuentes, depósitos, usuarios y la planificación.
 *  - Supervisor: supervisa ingresos, traslados y distribución; atiende incidentes.
 *  - Responsable de sector: registra la distribución y los incidentes de su sector.
 *  - Operador de planta: registra ingresos y traslados entre depósitos.
 *
 * El catálogo de endpoints SQL (módulo 'endpoints') lo ve el administrador.
 */
const TODOS = '*'

const ACCESO = {
  [ROL.ADMIN]: { ver: TODOS, editar: TODOS },
  [ROL.SUPERVISOR]: {
    ver: ['dashboard', 'depositos', 'ingresos', 'traslados', 'distribucion', 'incidentes', 'sectores', 'horarios', 'fuentes', 'reportes'],
    editar: ['ingresos', 'traslados', 'distribucion', 'incidentes'],
  },
  [ROL.RESPONSABLE]: {
    ver: ['dashboard', 'depositos', 'distribucion', 'incidentes', 'sectores', 'horarios', 'reportes'],
    editar: ['distribucion', 'incidentes'],
  },
  [ROL.OPERADOR]: {
    ver: ['dashboard', 'depositos', 'ingresos', 'traslados', 'fuentes', 'incidentes', 'reportes'],
    editar: ['ingresos', 'traslados', 'incidentes'],
  },
}

const SIN_ACCESO = { ver: ['dashboard'], editar: [] }

const incluye = (lista, modulo) => lista === TODOS || lista.includes(modulo)

export function puedeVer(idRol, modulo) {
  return incluye((ACCESO[idRol] ?? SIN_ACCESO).ver, modulo)
}

export function puedeEditar(idRol, modulo) {
  return incluye((ACCESO[idRol] ?? SIN_ACCESO).editar, modulo)
}
