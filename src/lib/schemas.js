import { z } from 'zod'

/**
 * Validaciones del lado del cliente con Zod. Replican las restricciones de la
 * base de datos (NOT NULL, VARCHAR(n), CHECK) para avisar antes de enviar.
 * La base de datos sigue siendo la fuente de verdad: si algo se escapa, el
 * error de PostgreSQL se traduce en lib/errors.js.
 */

export const texto = (etiqueta, max) =>
  z.string().trim().min(1, `${etiqueta} es obligatorio`).max(max, `Máximo ${max} caracteres`)

/** Texto opcional: '' se guarda como NULL */
export const textoOpcional = (max) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === '' ? null : v))

/** Llave foránea obligatoria (valor de un <select>) */
export const id = (mensaje = 'Seleccione una opción') =>
  z.coerce.number({ error: mensaje }).int(mensaje).positive(mensaje)

/** Llave foránea opcional: '' → null */
export const idOpcional = () =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().positive().nullable())

/** DECIMAL(12,2) > 0 */
export const cantidad = (etiqueta = 'La cantidad') =>
  z.coerce
    .number({ error: 'Ingrese un número válido' })
    .positive(`${etiqueta} debe ser mayor que 0`)
    .max(9_999_999_999.99, 'El valor es demasiado grande')
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Máximo 2 decimales')

export const fecha = (etiqueta = 'La fecha') => z.string().min(1, `${etiqueta} es obligatoria`)
export const hora = (etiqueta = 'La hora') => z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, `${etiqueta} es obligatoria`)

/** Compara horas "HH:mm" o "HH:mm:ss" */
export const horaMayor = (fin, inicio) => fin.padEnd(8, ':00').slice(0, 8) > inicio.padEnd(8, ':00').slice(0, 8)

export const correo = z.string().trim().toLowerCase().min(1, 'El correo es obligatorio').email('Correo no válido').max(120, 'Máximo 120 caracteres')

export const contrasena = z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres')
