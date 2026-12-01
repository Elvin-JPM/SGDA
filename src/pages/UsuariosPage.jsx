import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { KeyRound, Pencil, Trash, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { FilterBar, FilterSelect, SearchInput } from '@/components/Filters'
import { FormModal } from '@/components/form/FormModal'
import { SelectField, SwitchField, TextField } from '@/components/form/fields'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, RowActions } from '@/components/ui/DataTable'
import { Avatar, ErrorState, Switch } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { useDebounce } from '@/hooks/useDebounce'
import { useFormModal } from '@/hooks/useFormModal'
import { opciones, useLookup } from '@/hooks/useLookup'
import { useMutacion } from '@/hooks/useMutacion'
import { errorMessage } from '@/lib/errors'
import { contrasena, correo, id, texto } from '@/lib/schemas'
import { nombreCompleto } from '@/lib/utils'
import { actualizarUsuario, cambiarContrasena, crearUsuario, eliminarUsuario, listarUsuarios } from '@/services/usuarios'

const datos = {
  nombre: texto('El nombre', 80),
  apellido: texto('El apellido', 80),
  correo,
  id_rol: id('Seleccione el rol'),
  activo: z.boolean(),
}
const coinciden = (v) => v.contrasena === v.confirmar
const errorCoincidir = { path: ['confirmar'], message: 'Las contraseñas no coinciden' }

const schemaCrear = z.object({ ...datos, contrasena, confirmar: z.string() }).refine(coinciden, errorCoincidir)
const schemaEditar = z.object(datos)
const schemaClave = z.object({ contrasena, confirmar: z.string() }).refine(coinciden, errorCoincidir)

const inicialesCrear = () => ({ nombre: '', apellido: '', correo: '', id_rol: '', activo: true, contrasena: '', confirmar: '' })
const inicialesEditar = (u) => ({ nombre: u?.nombre ?? '', apellido: u?.apellido ?? '', correo: u?.correo ?? '', id_rol: u?.id_rol ?? '', activo: u?.activo ?? true })
const inicialesClave = () => ({ contrasena: '', confirmar: '' })

const TONOS_ROL = { 1: 'violet', 2: 'blue', 3: 'green', 4: 'cyan' }

export default function UsuariosPage() {
  const { usuario: yo, actualizarSesion } = useAuth()
  const [filtros, setFiltros] = useState({ busqueda: '', id_rol: '', estado: '' })
  const busqueda = useDebounce(filtros.busqueda)
  const consulta = useQuery({
    queryKey: ['usuarios', { ...filtros, busqueda }],
    queryFn: () => listarUsuarios({ ...filtros, busqueda }),
    placeholderData: keepPreviousData,
  })
  const { data: roles = [] } = useLookup('rol')
  const usuarios = consulta.data ?? []

  const crear = useFormModal(schemaCrear, inicialesCrear)
  const editar = useFormModal(schemaEditar, inicialesEditar)
  const clave = useFormModal(schemaClave, inicialesClave)
  const [eliminando, setEliminando] = useState(null)

  const mCrear = useMutacion(({ confirmar, ...v }) => crearUsuario(v), { tablas: ['usuario'], exito: 'Usuario creado', onSuccess: crear.cerrar })
  const mEditar = useMutacion((v) => actualizarUsuario(editar.editando.id_usuario, v), {
    tablas: ['usuario'],
    exito: 'Usuario actualizado',
    onSuccess: (_d, v) => {
      if (editar.editando.id_usuario === yo.id_usuario) {
        actualizarSesion({ nombre: v.nombre, apellido: v.apellido, correo: v.correo })
      }
      editar.cerrar()
    },
  })
  const mClave = useMutacion((v) => cambiarContrasena(clave.editando.id_usuario, v.contrasena), {
    exito: 'Contraseña actualizada',
    onSuccess: clave.cerrar,
  })
  const mActivo = useMutacion(({ u, activo }) => actualizarUsuario(u.id_usuario, { ...u, activo }), {
    tablas: ['usuario'],
    exito: (_d, { activo }) => (activo ? 'Usuario activado' : 'Usuario desactivado'),
  })
  const mBorrar = useMutacion((u) => eliminarUsuario(u.id_usuario), {
    tablas: ['usuario'],
    exito: 'Usuario eliminado',
    onSuccess: () => setEliminando(null),
  })

  const opcionesRol = opciones(roles, 'id_rol', 'nombre')
  const activos = usuarios.filter((u) => u.activo).length

  const columnas = [
    {
      key: 'usuario',
      header: 'Usuario',
      cell: (u) => (
        <span className="flex items-center gap-3">
          <Avatar nombre={u.nombre} apellido={u.apellido} />
          <span className="leading-tight">
            <span className="block font-medium text-fg">
              {nombreCompleto(u)}
              {u.id_usuario === yo.id_usuario && <span className="ml-2 text-xs font-normal text-primary">(tú)</span>}
            </span>
            <span className="block text-xs text-muted">{u.correo}</span>
          </span>
        </span>
      ),
    },
    { key: 'rol', header: 'Rol', cell: (u) => <Badge tone={TONOS_ROL[u.id_rol] ?? 'gray'}>{u.rol}</Badge> },
    {
      key: 'activo',
      header: 'Estado',
      cell: (u) => (
        <Switch
          checked={u.activo}
          disabled={u.id_usuario === yo.id_usuario}
          label={u.activo ? 'Activo' : 'Inactivo'}
          onChange={(activo) => mActivo.mutate({ u, activo }, { onError: (e) => toast.error(errorMessage(e)) })}
        />
      ),
    },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (u) => (
        <RowActions>
          <Button variant="ghost" size="icon-sm" onClick={() => clave.abrir(u)} aria-label="Cambiar contraseña" title="Cambiar contraseña">
            <KeyRound className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => editar.abrir(u)} aria-label="Editar" title="Editar">
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="danger-ghost"
            size="icon-sm"
            disabled={u.id_usuario === yo.id_usuario}
            onClick={() => setEliminando(u)}
            aria-label="Eliminar"
            title="Eliminar"
          >
            <Trash className="size-4" />
          </Button>
        </RowActions>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Usuarios"
        description="Personas con acceso al sistema y su rol. Las contraseñas se guardan como hash bcrypt."
        icon={Users}
        actions={<Button icon={UserPlus} onClick={() => crear.abrir()}>Nuevo usuario</Button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Usuarios listados" value={usuarios.length} loading={consulta.isPending} />
        <StatCard label="Activos" value={activos} loading={consulta.isPending} />
        {roles.slice(0, 2).map((r) => (
          <StatCard key={r.id_rol} label={r.nombre} value={usuarios.filter((u) => u.id_rol === r.id_rol).length} loading={consulta.isPending} />
        ))}
      </div>

      <Card>
        <FilterBar hayFiltros={Object.values(filtros).some(Boolean)} onClear={() => setFiltros({ busqueda: '', id_rol: '', estado: '' })}>
          <SearchInput value={filtros.busqueda} onChange={(v) => setFiltros((f) => ({ ...f, busqueda: v }))} placeholder="Nombre, apellido o correo…" />
          <FilterSelect label="Rol" value={filtros.id_rol} onChange={(v) => setFiltros((f) => ({ ...f, id_rol: v }))} options={opcionesRol} />
          <FilterSelect
            label="Estado"
            value={filtros.estado}
            onChange={(v) => setFiltros((f) => ({ ...f, estado: v }))}
            options={[
              { value: 'activos', label: 'Activos' },
              { value: 'inactivos', label: 'Inactivos' },
            ]}
          />
        </FilterBar>
        {consulta.error ? (
          <ErrorState error={consulta.error} onRetry={consulta.refetch} />
        ) : (
          <DataTable columns={columnas} rows={usuarios} rowKey={(u) => u.id_usuario} loading={consulta.isPending} fetching={consulta.isPlaceholderData} />
        )}
      </Card>

      <FormModal open={crear.abierto} onClose={crear.cerrar} title="Nuevo usuario" icon={UserPlus} form={crear.form} onSubmit={(v) => mCrear.mutateAsync(v)}>
        <CamposUsuario opcionesRol={opcionesRol} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="contrasena" type="password" label="Contraseña" required autoComplete="new-password" hint="Mínimo 8 caracteres" />
          <TextField name="confirmar" type="password" label="Confirmar contraseña" required autoComplete="new-password" />
        </div>
      </FormModal>

      <FormModal
        open={editar.abierto}
        onClose={editar.cerrar}
        title="Editar usuario"
        description={editar.editando?.correo}
        icon={Pencil}
        form={editar.form}
        onSubmit={(v) => mEditar.mutateAsync(v)}
      >
        <CamposUsuario opcionesRol={opcionesRol} />
      </FormModal>

      <FormModal
        open={clave.abierto}
        onClose={clave.cerrar}
        title="Cambiar contraseña"
        description={nombreCompleto(clave.editando)}
        icon={KeyRound}
        form={clave.form}
        onSubmit={(v) => mClave.mutateAsync(v)}
        size="sm"
      >
        <TextField name="contrasena" type="password" label="Nueva contraseña" required autoComplete="new-password" hint="Mínimo 8 caracteres" />
        <TextField name="confirmar" type="password" label="Confirmar contraseña" required autoComplete="new-password" />
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={mBorrar.isPending}
        message={
          <p>
            Se eliminará a <b className="text-fg">{nombreCompleto(eliminando)}</b>. Si registró movimientos o incidentes, la base de datos lo
            impedirá: en ese caso, desactívalo.
          </p>
        }
        onConfirm={() =>
          mBorrar.mutate(eliminando, {
            onError: (e) => {
              toast.error(errorMessage(e))
              setEliminando(null)
            },
          })
        }
      />
    </>
  )
}

function CamposUsuario({ opcionesRol }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="nombre" label="Nombres" required maxLength={80} />
        <TextField name="apellido" label="Apellidos" required maxLength={80} />
      </div>
      <TextField name="correo" type="email" label="Correo" required maxLength={120} placeholder="nombre@sgda.hn" />
      <SelectField name="id_rol" label="Rol" required options={opcionesRol} />
      <SwitchField name="activo" label="Usuario activo" description="Los usuarios inactivos no pueden iniciar sesión." />
    </>
  )
}
