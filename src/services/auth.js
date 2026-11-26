import { api } from '@/lib/api'

/**
 * Endpoint api_auth_login: la contraseña se compara dentro de PostgreSQL
 * contra el hash bcrypt; el hash nunca llega al navegador.
 */
export async function iniciarSesion(correo, contrasena) {
  const filas = await api('api_auth_login', { p_correo: correo, p_contrasena: contrasena })
  return filas?.[0] ?? null
}

/** Usuarios activos para los accesos rápidos de la pantalla de login. */
export function usuariosDemo() {
  return api('api_auth_usuarios_demo')
}
