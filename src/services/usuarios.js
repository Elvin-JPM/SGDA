import { api, num } from '@/lib/api'
import { AppError } from '@/lib/errors'

const exigirId = (id) => {
  if (id == null) throw new AppError('El usuario ya no existe. Puede que otra persona lo haya eliminado.')
  return id
}

/** El endpoint nunca devuelve contrasena_hash. */
export function listarUsuarios({ busqueda, id_rol, estado } = {}) {
  return api('api_usuario_listar', {
    p_buscar: busqueda?.trim(),
    p_id_rol: num(id_rol),
    p_activo: estado === 'activos' ? true : estado === 'inactivos' ? false : null,
  })
}

/** INSERT con la contraseña convertida a hash bcrypt dentro de la base de datos. */
export function crearUsuario({ id_rol, nombre, apellido, correo, contrasena, activo }) {
  return api('api_usuario_crear', {
    p_id_rol: id_rol,
    p_nombre: nombre,
    p_apellido: apellido,
    p_correo: correo,
    p_contrasena: contrasena,
    p_activo: activo,
  })
}

export async function actualizarUsuario(id, { id_rol, nombre, apellido, correo, activo }) {
  return exigirId(
    await api('api_usuario_actualizar', {
      p_id_usuario: id,
      p_id_rol: id_rol,
      p_nombre: nombre,
      p_apellido: apellido,
      p_correo: correo,
      p_activo: activo,
    }),
  )
}

export const cambiarContrasena = (id, contrasena) =>
  api('api_usuario_cambiar_contrasena', { p_id_usuario: id, p_contrasena: contrasena })

export async function eliminarUsuario(id) {
  return exigirId(await api('api_usuario_eliminar', { p_id_usuario: id }))
}
