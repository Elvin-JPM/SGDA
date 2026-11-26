import { useQuery } from '@tanstack/react-query'
import { lookups } from '@/services/lookups'

/** Catálogo en caché: const { data: fuentes = [] } = useLookup('fuente') */
export function useLookup(tabla) {
  return useQuery({
    queryKey: ['lookup', tabla],
    queryFn: lookups[tabla],
    staleTime: 5 * 60_000,
  })
}

/** Convierte filas en opciones de <select>. */
export function opciones(filas = [], valor, etiqueta, { soloActivos = false, incluir } = {}) {
  return filas
    // Con soloActivos se ocultan los inactivos, salvo el valor ya seleccionado (al editar)
    .filter((f) => !soloActivos || (f.activo !== false && f.activa !== false) || f[valor] === incluir)
    .map((f) => ({
      value: f[valor],
      label: typeof etiqueta === 'function' ? etiqueta(f) : f[etiqueta],
    }))
}
