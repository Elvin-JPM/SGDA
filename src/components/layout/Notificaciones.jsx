import { Toaster } from 'sonner'
import { useTheme } from '@/hooks/useTheme'

/** Avisos emergentes (toasts) que siguen el tema claro/oscuro. */
export function Notificaciones() {
  const { oscuro } = useTheme()
  return <Toaster position="top-right" richColors closeButton theme={oscuro ? 'dark' : 'light'} />
}
