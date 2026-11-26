import {
  differenceInMinutes,
  format,
  formatDistanceToNow,
  getISODay,
  isValid,
  parseISO,
  startOfMonth,
  subDays,
} from 'date-fns'
import { es } from 'date-fns/locale'

/** Unidad de volumen usada en todo el sistema. */
export const UNIDAD = 'm³'

const nf = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 2 })
const nf0 = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('es-HN', { notation: 'compact', maximumFractionDigits: 1 })

export const fmtNum = (n) => nf.format(Number(n ?? 0))
export const fmtEntero = (n) => nf0.format(Number(n ?? 0))
export const fmtCompacto = (n) => compact.format(Number(n ?? 0))
export const fmtVol = (n) => `${fmtNum(n)} ${UNIDAD}`
export const fmtVolCompacto = (n) => `${fmtCompacto(n)} ${UNIDAD}`
export const fmtPct = (n, dec = 1) => `${Number(n ?? 0).toFixed(dec).replace(/\.0+$/, '')}%`

/**
 * Las fechas de PostgreSQL (DATE / TIMESTAMP sin zona) se interpretan como
 * hora local. parseISO lo hace bien; `new Date('2026-10-01')` NO (usa UTC).
 */
export function parseFecha(valor) {
  if (!valor) return null
  if (valor instanceof Date) return valor
  const d = parseISO(valor)
  return isValid(d) ? d : null
}

const f = (valor, patron) => {
  const d = parseFecha(valor)
  return d ? format(d, patron, { locale: es }) : '—'
}

export const fmtFecha = (v) => f(v, 'd MMM yyyy')
export const fmtFechaCorta = (v) => f(v, 'd MMM')
export const fmtFechaHora = (v) => f(v, "d MMM yyyy, HH:mm")
export const fmtFechaLarga = (v) => f(v, "EEEE d 'de' MMMM 'de' yyyy")
export const fmtHora = (t) => (t ? String(t).slice(0, 5) : '—')

export function fmtRelativo(valor) {
  const d = parseFecha(valor)
  return d ? formatDistanceToNow(d, { addSuffix: true, locale: es }) : '—'
}

/** Duración entre dos horas "HH:mm[:ss]" → "11 h" / "7 h 30 min" */
export function fmtDuracion(inicio, fin) {
  if (!inicio || !fin) return '—'
  const base = '2000-01-01T'
  const min = differenceInMinutes(parseISO(base + fin), parseISO(base + inicio))
  if (min <= 0) return '—'
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Días de la semana según ISO-8601 (1 = lunes … 7 = domingo), igual que horario_suministro. */
export const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export const DIAS_CORTOS = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export const diaSemana = (fecha) => getISODay(parseFecha(fecha) ?? new Date())

/** "2026-11-19" */
export const hoyISO = () => format(new Date(), 'yyyy-MM-dd')
/** "2026-11-19T14:05" (formato de <input type="datetime-local">) */
export const ahoraLocal = () => format(new Date(), "yyyy-MM-dd'T'HH:mm")
/** Recorta un TIMESTAMP de la BD al formato de <input type="datetime-local"> */
export const aInputFechaHora = (v) => (v ? String(v).slice(0, 16) : '')
/** Recorta un TIME de la BD al formato de <input type="time"> */
export const aInputHora = (v) => (v ? String(v).slice(0, 5) : '')

/** Rangos rápidos de fechas: '7d' | '30d' | '90d' | 'mes' | 'todo' → { desde, hasta } */
export function rangoPreset(clave) {
  const hoy = new Date()
  const iso = (d) => format(d, 'yyyy-MM-dd')
  switch (clave) {
    case '7d':
      return { desde: iso(subDays(hoy, 6)), hasta: iso(hoy) }
    case '30d':
      return { desde: iso(subDays(hoy, 29)), hasta: iso(hoy) }
    case '90d':
      return { desde: iso(subDays(hoy, 89)), hasta: iso(hoy) }
    case 'mes':
      return { desde: iso(startOfMonth(hoy)), hasta: iso(hoy) }
    default:
      return { desde: '', hasta: '' }
  }
}
