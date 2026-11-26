import { Lock } from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Misc'
import { useAuth } from './AuthContext'

/** Redirige al login si no hay sesión. */
export function RequireAuth({ children }) {
  const { usuario } = useAuth()
  const location = useLocation()
  if (!usuario) return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  return children
}

/** Muestra un aviso si el rol del usuario no puede ver el módulo. */
export function RequirePermiso({ modulo, children }) {
  const { puedeVer, usuario } = useAuth()
  if (puedeVer(modulo)) return children
  return (
    <EmptyState
      icon={Lock}
      title="Sin acceso a este módulo"
      description={`Tu rol (${usuario?.rol}) no tiene permiso para ver esta sección.`}
      action={
        <Link to="/">
          <Button variant="secondary">Volver al dashboard</Button>
        </Link>
      }
      className="py-24"
    />
  )
}
