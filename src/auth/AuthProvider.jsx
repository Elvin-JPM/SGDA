import { useCallback, useMemo, useState } from 'react'
import { queryClient } from '@/lib/queryClient'
import { AppError } from '@/lib/errors'
import { iniciarSesion } from '@/services/auth'
import { AuthContext } from './AuthContext'
import { puedeEditar, puedeVer } from './permissions'

const CLAVE = 'sgda.sesion'

function leerSesion() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) ?? null
  } catch {
    return null
  }
}

/**
 * Mantiene el usuario que inició sesión. El login se valida en la base de
 * datos con el endpoint api_auth_login (bcrypt vía pgcrypto) y la sesión se guarda
 * en localStorage para no pedir la contraseña al recargar.
 */
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(leerSesion)

  const login = useCallback(async (correo, contrasena) => {
    const u = await iniciarSesion(correo, contrasena)
    if (!u) throw new AppError('Correo o contraseña incorrectos.')
    if (!u.activo) throw new AppError('Tu cuenta está desactivada. Contacta al administrador.')
    localStorage.setItem(CLAVE, JSON.stringify(u))
    setUsuario(u)
    return u
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(CLAVE)
    queryClient.clear()
    setUsuario(null)
  }, [])

  const actualizarSesion = useCallback((cambios) => {
    setUsuario((actual) => {
      if (!actual) return actual
      const nuevo = { ...actual, ...cambios }
      localStorage.setItem(CLAVE, JSON.stringify(nuevo))
      return nuevo
    })
  }, [])

  const value = useMemo(
    () => ({
      usuario,
      login,
      logout,
      actualizarSesion,
      puedeVer: (modulo) => !!usuario && puedeVer(usuario.id_rol, modulo),
      puedeEditar: (modulo) => !!usuario && puedeEditar(usuario.id_rol, modulo),
    }),
    [usuario, login, logout, actualizarSesion],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
