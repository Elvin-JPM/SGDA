const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/**
 * Mensaje de error si las variables de entorno faltan o siguen con el valor
 * de ejemplo. La app muestra una pantalla de ayuda en lugar de fallar.
 */
export const supabaseConfigError = !url || !key
  ? 'Faltan las variables VITE_SUPABASE_URL y/o VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env.local.'
  : url.includes('YOUR_PROJECT_REF') || key.includes('YOUR_KEY')
    ? 'El archivo .env.local todavía tiene los valores de ejemplo. Reemplázalos con los de tu proyecto de Supabase.'
    : null

/** Dirección del proyecto y clave publishable que usa lib/api.js para llamar a los endpoints. */
export const supabaseUrl = (url ?? '').replace(/\/+$/, '')
export const supabaseKey = key ?? ''
