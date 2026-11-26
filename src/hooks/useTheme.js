import { useCallback, useSyncExternalStore } from 'react'

const CLAVE = 'sgda.tema'

function suscribir(callback) {
  const observer = new MutationObserver(callback)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const esOscuro = () => document.documentElement.classList.contains('dark')

/** Tema claro/oscuro. El tema inicial lo aplica un script en index.html. */
export function useTheme() {
  const oscuro = useSyncExternalStore(suscribir, esOscuro)

  const alternar = useCallback(() => {
    const nuevo = !esOscuro()
    document.documentElement.classList.toggle('dark', nuevo)
    try {
      localStorage.setItem(CLAVE, nuevo ? 'oscuro' : 'claro')
    } catch {
      // almacenamiento no disponible: el tema solo dura la sesión
    }
  }, [])

  return { oscuro, alternar }
}
