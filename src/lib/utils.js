import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Combina clases de Tailwind resolviendo conflictos: cn('p-2', cond && 'p-4') */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export const nombreCompleto = (u) => (u?.nombre ? `${u.nombre} ${u.apellido ?? ''}`.trim() : '—')

/**
 * Los endpoints devuelven los datos de una persona en columnas con prefijo
 * (usuario_nombre, usuario_apellido). persona(fila, 'usuario') las junta en
 * { nombre, apellido } para mostrarlas con Avatar / PersonaCell.
 */
export const persona = (fila, prefijo) =>
  fila?.[`${prefijo}_nombre`] ? { nombre: fila[`${prefijo}_nombre`], apellido: fila[`${prefijo}_apellido`] ?? '' } : null

/** "Andrea Lizeth Banegas" → "AB" */
export function iniciales(nombre = '', apellido = '') {
  const a = nombre.trim().charAt(0)
  const b = apellido.trim().charAt(0)
  return (a + b).toUpperCase() || '?'
}

export const sumar = (filas, campo) => filas.reduce((acc, f) => acc + Number(f[campo] ?? 0), 0)

/** Convierte '' en null (para columnas opcionales). */
export const vacioANull = (v) => (v === '' || v === undefined ? null : v)
