import { useQuery } from '@tanstack/react-query'
import { CalendarClock, MapPin, MapPinned, Pencil, Plus, Trash, TriangleExclamationPoint, UserRound, Waypoints } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { FormModal } from '@/components/form/FormModal'
import { SelectField, SwitchField, TextField } from '@/components/form/fields'
import { Badge, EstadoActivo } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, RowActions } from '@/components/ui/DataTable'
import { Avatar, EmptyState, ErrorState, Skeleton } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { useFormModal } from '@/hooks/useFormModal'
import { opciones, useLookup } from '@/hooks/useLookup'
import { useMutacion } from '@/hooks/useMutacion'
import { ROL } from '@/lib/constants'
import { errorMessage } from '@/lib/errors'
import { DIAS_CORTOS, fmtFecha, fmtHora, fmtVol } from '@/lib/format'
import { id, idOpcional, texto, textoOpcional } from '@/lib/schemas'
import { cn, nombreCompleto, persona } from '@/lib/utils'
import { localidades, sectores as servicioSectores } from '@/services/crud'
import { listarSectoresDetalle, resumenSectores } from '@/services/infraestructura'

const schemaSector = z.object({
  nombre: texto('El nombre', 100),
  id_responsable: idOpcional(),
  activo: z.boolean(),
})
const inicialesSector = (s) =>
  s ? { nombre: s.nombre, id_responsable: s.id_responsable ?? '', activo: s.activo } : { nombre: '', id_responsable: '', activo: true }

const schemaLocalidad = z.object({
  id_sector: id('Seleccione el sector'),
  nombre: texto('El nombre', 100),
  descripcion: textoOpcional(200),
})
const inicialesLocalidad = (l, extra) =>
  l ? { id_sector: l.id_sector, nombre: l.nombre, descripcion: l.descripcion ?? '' } : { id_sector: extra?.id_sector ?? '', nombre: '', descripcion: '' }

export default function SectoresPage() {
  const { puedeEditar } = useAuth()
  const editable = puedeEditar('sectores')
  const detalle = useQuery({ queryKey: ['sectores', 'detalle'], queryFn: listarSectoresDetalle })
  const resumen = useQuery({ queryKey: ['sectores', 'resumen'], queryFn: resumenSectores })
  const { data: usuarios = [] } = useLookup('usuario')
  const [seleccion, setSeleccion] = useState(null)

  const sectores = detalle.data ?? []
  const actual = sectores.find((s) => s.id_sector === seleccion) ?? sectores[0]
  const stats = (resumen.data ?? []).find((r) => r.id_sector === actual?.id_sector)

  const modalSector = useFormModal(schemaSector, inicialesSector)
  const modalLocalidad = useFormModal(schemaLocalidad, inicialesLocalidad)
  const [eliminando, setEliminando] = useState(null) // { tipo: 'sector' | 'localidad', fila }

  const guardarSector = useMutacion(
    (v) => (modalSector.editando ? servicioSectores.actualizar(modalSector.editando.id_sector, v) : servicioSectores.crear(v)),
    {
      tablas: ['sector'],
      exito: modalSector.editando ? 'Sector actualizado' : 'Sector creado',
      // El endpoint devuelve el id del sector (INSERT/UPDATE … RETURNING id_sector)
      onSuccess: (idSector) => {
        modalSector.cerrar()
        if (idSector) setSeleccion(idSector)
      },
    },
  )
  const guardarLocalidad = useMutacion(
    (v) =>
      modalLocalidad.editando
        ? localidades.actualizar(modalLocalidad.editando.id_localidad, v)
        : localidades.crear(v),
    { tablas: ['localidad'], exito: modalLocalidad.editando ? 'Localidad actualizada' : 'Localidad agregada', onSuccess: modalLocalidad.cerrar },
  )
  const borrar = useMutacion(
    ({ tipo, fila }) =>
      tipo === 'sector' ? servicioSectores.eliminar(fila.id_sector) : localidades.eliminar(fila.id_localidad),
    {
      tablas: ['sector', 'localidad'],
      exito: (_d, { tipo }) => (tipo === 'sector' ? 'Sector eliminado' : 'Localidad eliminada'),
      onSuccess: () => setEliminando(null),
    },
  )

  // Responsables sugeridos: usuarios con rol "Responsable de sector" primero
  const opcionesResponsable = opciones(
    [...usuarios].sort((a, b) => (a.id_rol === ROL.RESPONSABLE ? -1 : 0) - (b.id_rol === ROL.RESPONSABLE ? -1 : 0)),
    'id_usuario',
    (u) => `${nombreCompleto(u)}${u.id_rol === ROL.RESPONSABLE ? '' : ' (otro rol)'}`,
    { soloActivos: true, incluir: modalSector.editando?.id_responsable },
  )

  return (
    <>
      <PageHeader
        title="Sectores y localidades"
        description="Zonas de distribución, su responsable y las colonias o barrios que abastecen."
        icon={MapPin}
        actions={editable && <Button icon={Plus} onClick={() => modalSector.abrir()}>Nuevo sector</Button>}
      />

      {detalle.error ? (
        <Card>
          <ErrorState error={detalle.error} onRetry={detalle.refetch} />
        </Card>
      ) : detalle.isPending ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <Skeleton className="h-[480px] rounded-2xl" />
          <Skeleton className="h-[480px] rounded-2xl" />
        </div>
      ) : !sectores.length ? (
        <Card>
          <EmptyState icon={MapPin} title="No hay sectores registrados" />
        </Card>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
          {/* Lista de sectores */}
          <Card className="p-2">
            <ul className="space-y-1">
              {sectores.map((s) => {
                const r = (resumen.data ?? []).find((x) => x.id_sector === s.id_sector)
                const activo = s.id_sector === actual?.id_sector
                return (
                  <li key={s.id_sector}>
                    <button
                      type="button"
                      onClick={() => setSeleccion(s.id_sector)}
                      className={cn(
                        'w-full cursor-pointer rounded-xl px-3 py-3 text-left transition',
                        activo ? 'bg-primary-soft ring-1 ring-primary/30' : 'hover:bg-surface-2',
                        !s.activo && 'opacity-60',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('font-medium', activo ? 'text-primary' : 'text-fg')}>{s.nombre}</span>
                        {r?.incidentes_abiertos > 0 && (
                          <Badge tone="orange" icon={TriangleExclamationPoint}>
                            {r.incidentes_abiertos}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {s.localidades.length} localidades · {s.horarios.filter((h) => h.activo).length} horarios
                      </p>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>

          {/* Detalle del sector seleccionado */}
          {actual && (
            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold tracking-tight text-fg">{actual.nombre}</h2>
                      <EstadoActivo activo={actual.activo} />
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      {actual.id_responsable ? (
                        <>
                          <Avatar nombre={actual.responsable_nombre} apellido={actual.responsable_apellido} />
                          <div className="leading-tight">
                            <p className="text-sm font-medium text-fg">{nombreCompleto(persona(actual, 'responsable'))}</p>
                            <p className="text-xs text-muted">Responsable · {actual.responsable_correo}</p>
                          </div>
                        </>
                      ) : (
                        <p className="flex items-center gap-2 text-sm text-muted">
                          <UserRound className="size-4" /> Sin responsable asignado
                        </p>
                      )}
                    </div>
                  </div>
                  {editable && (
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" icon={Pencil} onClick={() => modalSector.abrir(actual)}>
                        Editar
                      </Button>
                      <Button variant="danger-ghost" size="sm" icon={Trash} onClick={() => setEliminando({ tipo: 'sector', fila: actual })}>
                        Eliminar
                      </Button>
                    </div>
                  )}
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    { label: 'Volumen distribuido', valor: fmtVol(stats?.volumen_distribuido) },
                    { label: 'Jornadas', valor: stats?.jornadas ?? '—' },
                    { label: 'Última distribución', valor: stats?.ultima_fecha ? fmtFecha(stats.ultima_fecha) : '—' },
                    { label: 'Incidentes (abiertos / total)', valor: stats ? `${stats.incidentes_abiertos} / ${stats.incidentes_total}` : '—' },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-surface-2 px-3 py-2.5">
                      <dt className="text-xs text-muted">{s.label}</dt>
                      <dd className="tabular mt-0.5 font-semibold text-fg">{s.valor}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5">
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-fg">
                    <CalendarClock className="size-4 text-muted" /> Horarios de suministro
                  </p>
                  {actual.horarios.length ? (
                    <div className="flex flex-wrap gap-2">
                      {actual.horarios.map((h) => (
                        <span
                          key={h.id_horario}
                          className={cn(
                            'tabular rounded-lg border px-2.5 py-1 text-xs',
                            h.activo ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200' : 'border-dashed border-border text-muted line-through',
                          )}
                        >
                          <b className="font-semibold">{DIAS_CORTOS[h.dia_semana]}</b> {fmtHora(h.hora_inicio)}–{fmtHora(h.hora_fin)}
                        </span>
                      ))}
                      <Link to="/horarios" className="px-1 py-1 text-xs font-medium text-primary hover:underline">
                        Gestionar
                      </Link>
                    </div>
                  ) : (
                    <p className="text-sm text-muted">Sin horarios programados.</p>
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Localidades"
                  description={`Colonias y barrios abastecidos por ${actual.nombre}`}
                  icon={MapPinned}
                  actions={
                    editable && (
                      <Button size="sm" icon={Plus} onClick={() => modalLocalidad.abrir(null, { id_sector: actual.id_sector })}>
                        Agregar
                      </Button>
                    )
                  }
                />
                <div className="p-5 pt-4">
                  <DataTable
                    className="rounded-xl border border-border"
                    columns={[
                      { key: 'nombre', header: 'Localidad', cell: (l) => <span className="font-medium">{l.nombre}</span> },
                      { key: 'descripcion', header: 'Descripción', cell: (l) => <span className="text-fg-2">{l.descripcion ?? '—'}</span> },
                      editable && {
                        key: 'acciones',
                        header: '',
                        align: 'right',
                        cell: (l) => (
                          <RowActions>
                            <Button variant="ghost" size="icon-sm" onClick={() => modalLocalidad.abrir(l)} aria-label="Editar" title="Editar">
                              <Pencil className="size-4" />
                            </Button>
                            <Button variant="danger-ghost" size="icon-sm" onClick={() => setEliminando({ tipo: 'localidad', fila: l })} aria-label="Eliminar" title="Eliminar">
                              <Trash className="size-4" />
                            </Button>
                          </RowActions>
                        ),
                      },
                    ].filter(Boolean)}
                    rows={actual.localidades}
                    rowKey={(l) => l.id_localidad}
                    empty={<EmptyState icon={MapPinned} title="Este sector aún no tiene localidades" />}
                  />
                </div>
              </Card>

              <Link to="/distribucion" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <Waypoints className="size-4" /> Ver la distribución de agua por sector
              </Link>
            </div>
          )}
        </div>
      )}

      <FormModal
        open={modalSector.abierto}
        onClose={modalSector.cerrar}
        title={modalSector.editando ? 'Editar sector' : 'Nuevo sector'}
        icon={MapPin}
        form={modalSector.form}
        onSubmit={(v) => guardarSector.mutateAsync(v)}
      >
        <TextField name="nombre" label="Nombre" required maxLength={100} placeholder="Zona …" />
        <SelectField name="id_responsable" label="Responsable" placeholder="Sin responsable" options={opcionesResponsable} />
        <SwitchField name="activo" label="Sector activo" description="Los sectores inactivos no aparecen al registrar distribución." />
      </FormModal>

      <FormModal
        open={modalLocalidad.abierto}
        onClose={modalLocalidad.cerrar}
        title={modalLocalidad.editando ? 'Editar localidad' : 'Agregar localidad'}
        icon={MapPinned}
        form={modalLocalidad.form}
        onSubmit={(v) => guardarLocalidad.mutateAsync(v)}
      >
        <SelectField name="id_sector" label="Sector" required options={opciones(sectores, 'id_sector', 'nombre')} />
        <TextField name="nombre" label="Nombre" required maxLength={100} placeholder="Colonia …" />
        <TextField name="descripcion" label="Descripción" maxLength={200} />
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará {eliminando?.tipo === 'sector' ? 'el sector' : 'la localidad'} <b className="text-fg">{eliminando?.fila?.nombre}</b>.
            {eliminando?.tipo === 'sector' && ' Si tiene localidades, horarios o distribuciones, la base de datos lo impedirá.'}
          </p>
        }
        onConfirm={() =>
          borrar.mutate(eliminando, {
            onError: (err) => {
              toast.error(errorMessage(err))
              setEliminando(null)
            },
          })
        }
      />
    </>
  )
}
