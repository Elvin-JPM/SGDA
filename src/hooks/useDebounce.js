import { useEffect, useState } from 'react'

/** Devuelve el valor después de `ms` milisegundos sin cambios (para búsquedas). */
export function useDebounce(valor, ms = 350) {
  const [debounced, setDebounced] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return debounced
}
