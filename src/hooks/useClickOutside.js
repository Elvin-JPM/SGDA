import { useEffect, useRef } from 'react'

/** Ejecuta `onFuera` al hacer clic fuera del elemento o al presionar Esc. */
export function useClickOutside(activo, onFuera) {
  const ref = useRef(null)
  const callback = useRef(onFuera)

  useEffect(() => {
    callback.current = onFuera
  }, [onFuera])

  useEffect(() => {
    if (!activo) return
    const clic = (e) => ref.current && !ref.current.contains(e.target) && callback.current()
    const tecla = (e) => e.key === 'Escape' && callback.current()
    document.addEventListener('mousedown', clic)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', clic)
      document.removeEventListener('keydown', tecla)
    }
  }, [activo])

  return ref
}
