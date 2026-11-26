import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

/** Sesión actual: { usuario, login, logout, puedeVer, puedeEditar } */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
