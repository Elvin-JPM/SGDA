import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Container, MapPin, Pencil, Plus, SquareKanban, Table2, Trash, TriangleExclamationPoint, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { FilterBar, FilterSelect, SearchInput } from '@/components/Filters'
import { FormModal } from '@/components/form/FormModal'
import { RadioCards, SelectField, TextareaField, TextField } from '@/components/form/fields'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, Pagination, RowActions } from '@/components/ui/DataTable'
import { Avatar, ErrorState, PersonaCell, Segmented, Skeleton } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDebounce } from '@/hooks/useDebounce'
import { useFormModal } from '@/hooks/useFormModal'
import { opciones, useLookup } from '@/hooks/useLookup'
import { useMutacion } from '@/hooks/useMutacion'
import { useTableState } from '@/hooks/useTableState'
import { ESTADO } from '@/lib/constants'
import { errorMessage } from '@/lib/errors'
import { aInputFechaHora, ahoraLocal, fmtFechaHora, fmtRelativo } from '@/lib/format'
import { invalidarTabla, queryClient } from '@/lib/queryClient'
import { fecha, id, idOpcional, texto } from '@/lib/schemas'
import { cn, nombreCompleto, persona } from '@/lib/utils'
import { estiloEstado, estiloPrioridad } from '@/lib/visual'
import { IconoTipoIncidente } from '@/components/IconoTipoIncidente'
import { incidentes } from '@/services/crud'
import { cambiarEstadoIncidente, listarIncidentes, listarIncidentesTablero } from '@/services/incidentes'

const schema = z
  .object({
    id_tipo_incidente: id('Seleccione el tipo'),
    id_prioridad: id('Seleccione la prioridad'),
    id_estado: id('Seleccione el estado'),
    ubicacion: z.enum(['deposito', 'sector']),
    id_deposito: idOpcional(),
    id_sector: idOpcional(),
    id_usuario_atendio: idOpcional(),
    descripcion: texto('La descripción', 500),
    fecha: fecha(),
  })
  // Igual que el CHECK chk_incidente_ubicacion: depósito XOR sector
  .superRefine((v, ctx) => {
    if (v.ubicacion === 'deposito' && !v.id_deposito) ctx.addIssue({ code: 'custom', path: ['id_deposito'], message: 'Seleccione el depósito' })
    if (v.ubicacion === 'sector' && !v.id_sector) ctx.addIssue({ code: 'custom', path: ['id_sector'], message: 'Seleccione el sector' })
  })
  .transform(({ ubicacion, ...v }) => ({
    ...v,
    id_deposito: ubicacion === 'deposito' ? v.id_deposito : null,
    id_sector: ubicacion === 'sector' ? v.id_sector : null,
  }))

const valoresIniciales = (i) =>
  i
    ? {
        id_tipo_incidente: i.id_tipo_incidente,
        id_prioridad: i.id_prioridad,
        id_estado: i.id_estado,
        ubicacion: i.id_deposito ? 'deposito' : 'sector',
        id_deposito: i.id_deposito ?? '',
        id_sector: i.id_sector ?? '',
        id_usuario_atendio: i.id_usuario_atendio ?? '',
        descripcion: i.descripcion,
        fecha: aInputFechaHora(i.fecha),
      }
    : {
        id_tipo_incidente: '',
        id_prioridad: 2,
        id_estado: ESTADO.PENDIENTE,
        ubicacion: 'sector',
        id_deposito: '',
        id_sector: '',
        id_usuario_atendio: '',
        descripcion: '',
        fecha: ahoraLocal(),
      }

const FILTROS_VACIOS = { busqueda: '', id_tipo_incidente: '', id_prioridad: '', ubicacion: '', id_estado: '' }

/** Selector de depósito o sector según la opción elegida */
function CampoUbicacion({ depositos, sectores, editando }) {
  const ubicacion = useWatch({ name: 'ubicacion' })
  return (
    <>
      <RadioCards
        name="ubicacion"
        label="¿Dónde ocurre?"
        options={[
          { value: 'sector', label: 'En un sector', icon: MapPin },
          { value: 'deposito', label: 'En un depósito', icon: Container },
        ]}
      />
      {ubicacion === 'deposito' ? (
        <SelectField name="id_deposito" label="Depósito" required options={opciones(depositos, 'id_deposito', 'nombre', { soloActivos: true, incluir: editando?.id_deposito })} />
      ) : (
        <SelectField name="id_sector" label="Sector" required options={opciones(sectores, 'id_sector', 'nombre', { soloActivos: true, incluir: editando?.id_sector })} />
      )}
    </>
  )
}

export default function IncidentesPage() {
  const { usuario, puedeEditar } = useAuth()
  const editable = puedeEditar('incidentes')
  const [vista, setVista] = useState('tablero')
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const tabla = useTableState({ sortKey: 'fecha' })
  const busqueda = useDebounce(filtros.busqueda)
  const filtrosConsulta = { ...filtros, busqueda, id_estado: vista === 'tabla' ? filtros.id_estado : '' }
  const filtrar = (cambios) => {
    setFiltros((f) => ({ ...f, ...cambios }))
    tabla.reiniciar()
  }
  const hayFiltros = Object.values(filtros).some(Boolean)

  const tablero = useQuery({
    queryKey: ['incidentes', 'tablero', filtrosConsulta],
    queryFn: () => listarIncidentesTablero(filtrosConsulta),
    placeholderData: keepPreviousData,
    enabled: vista === 'tablero',
  })
  const lista = useQuery({
    queryKey: ['incidentes', 'lista', filtrosConsulta, tabla.page, tabla.pageSize, tabla.sortKey, tabla.asc],
    queryFn: () => listarIncidentes(filtrosConsulta, tabla),
    placeholderData: keepPreviousData,
    enabled: vista === 'tabla',
  })

  const { data: tipos = [] } = useLookup('tipo_incidente')
  const { data: prioridades = [] } = useLookup('prioridad')
  const { data: estados = [] } = useLookup('estado_incidente')
  const { data: depositos = [] } = useLookup('deposito')
  const { data: sectores = [] } = useLookup('sector')
  const { data: usuarios = [] } = useLookup('usuario')

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)
  const e = modal.editando

  const guardar = useMutacion(
    (v) =>
      e
        ? incidentes.actualizar(e.id_incidente, v)
        : incidentes.crear({ ...v, id_usuario_creo: usuario.id_usuario }),
    { tablas: ['incidente'], exito: e ? 'Incidente actualizado' : 'Incidente reportado', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((i) => incidentes.eliminar(i.id_incidente), {
    tablas: ['incidente'],
    exito: 'Incidente eliminado',
    onSuccess: () => setEliminando(null),
  })

  // Cambio de estado con actualización optimista (la tarjeta se mueve al instante)
  const claveTablero = ['incidentes', 'tablero', filtrosConsulta]
  const mover = useMutation({
    // El endpoint registra quién atiende al pasar a "En atención" o "Resuelto"
    mutationFn: ({ inc, idEstado }) => cambiarEstadoIncidente(inc.id_incidente, idEstado, usuario.id_usuario),
    onMutate: async ({ inc, idEstado }) => {
      await queryClient.cancelQueries({ queryKey: claveTablero })
      const anterior = queryClient.getQueryData(claveTablero)
      const estado = estados.find((s) => s.id_estado === idEstado)?.nombre
      queryClient.setQueryData(claveTablero, (filas = []) =>
        filas.map((f) => (f.id_incidente === inc.id_incidente ? { ...f, id_estado: idEstado, estado } : f)),
      )
      return { anterior }
    },
    onError: (err, _vars, ctx) => {
      queryClient.setQueryData(claveTablero, ctx?.anterior)
      toast.error(errorMessage(err))
    },
    onSuccess: (_d, { idEstado }) => toast.success(`Incidente movido a "${estados.find((s) => s.id_estado === idEstado)?.nombre}"`),
    onSettled: () => invalidarTabla('incidente'),
  })

  const opcionesUsuarios = opciones(usuarios, 'id_usuario', nombreCompleto, { soloActivos: true, incluir: e?.id_usuario_atendio })

  return (
    <>
      <PageHeader
        title="Incidentes"
        description="Fugas, interrupciones y daños reportados en depósitos y sectores."
        icon={TriangleExclamationPoint}
        actions={
          <>
            <Segmented
              value={vista}
              onChange={setVista}
              options={[
                { value: 'tablero', label: 'Tablero', icon: SquareKanban },
                { value: 'tabla', label: 'Tabla', icon: Table2 },
              ]}
            />
            {editable && (
              <Button icon={Plus} onClick={() => modal.abrir()}>
                Reportar incidente
              </Button>
            )}
          </>
        }
      />

      <Card className="mb-4">
        <FilterBar hayFiltros={hayFiltros} onClear={() => filtrar(FILTROS_VACIOS)} className="border-b-0">
          <SearchInput value={filtros.busqueda} onChange={(v) => filtrar({ busqueda: v })} placeholder="Buscar en la descripción…" />
          <FilterSelect label="Tipo" value={filtros.id_tipo_incidente} onChange={(v) => filtrar({ id_tipo_incidente: v })} options={opciones(tipos, 'id_tipo_incidente', 'nombre')} />
          <FilterSelect label="Prioridad" value={filtros.id_prioridad} onChange={(v) => filtrar({ id_prioridad: v })} options={opciones(prioridades, 'id_prioridad', 'nombre')} />
          <FilterSelect
            label="Ubicación"
            value={filtros.ubicacion}
            onChange={(v) => filtrar({ ubicacion: v })}
            options={[
              { value: 'deposito', label: 'En depósitos' },
              { value: 'sector', label: 'En sectores' },
            ]}
          />
          {vista === 'tabla' && (
            <FilterSelect label="Estado" value={filtros.id_estado} onChange={(v) => filtrar({ id_estado: v })} options={opciones(estados, 'id_estado', 'nombre')} />
          )}
        </FilterBar>
      </Card>

      {vista === 'tablero' ? (
        tablero.error ? (
          <Card>
            <ErrorState error={tablero.error} onRetry={tablero.refetch} />
          </Card>
        ) : (
          <Tablero
            estados={estados}
            incidentes={tablero.data}
            cargando={tablero.isPending}
            editable={editable}
            onMover={(inc, idEstado) => inc.id_estado !== idEstado && mover.mutate({ inc, idEstado })}
            onAbrir={(inc) => editable && modal.abrir(inc)}
          />
        )
      ) : (
        <Card>
          {lista.error ? (
            <ErrorState error={lista.error} onRetry={lista.refetch} />
          ) : (
            <>
              <DataTable
                columns={columnasTabla({ editable, onEditar: modal.abrir, onEliminar: setEliminando })}
                rows={lista.data?.rows}
                rowKey={(i) => i.id_incidente}
                loading={lista.isPending}
                fetching={lista.isPlaceholderData}
                sort={tabla}
                onSort={tabla.ordenar}
              />
              <Pagination page={tabla.page} pageSize={tabla.pageSize} total={lista.data?.total ?? 0} onPageChange={tabla.setPage} onPageSizeChange={tabla.setPageSize} />
            </>
          )}
        </Card>
      )}

      <FormModal
        open={modal.abierto}
        onClose={modal.cerrar}
        title={e ? `Incidente #${e.id_incidente}` : 'Reportar incidente'}
        description={e ? `Reportado por ${nombreCompleto(persona(e, 'creador'))} · ${fmtFechaHora(e.fecha)}` : 'Se registrará a tu nombre.'}
        icon={TriangleExclamationPoint}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
        size="lg"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField name="id_tipo_incidente" label="Tipo" required options={opciones(tipos, 'id_tipo_incidente', 'nombre')} />
          <SelectField name="id_prioridad" label="Prioridad" required options={opciones(prioridades, 'id_prioridad', 'nombre')} />
          <SelectField name="id_estado" label="Estado" required options={opciones(estados, 'id_estado', 'nombre')} />
        </div>
        <CampoUbicacion depositos={depositos} sectores={sectores} editando={e} />
        <TextareaField name="descripcion" label="Descripción" required maxLength={500} placeholder="Describe qué ocurre y dónde…" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="fecha" type="datetime-local" label="Fecha y hora" required />
          <SelectField name="id_usuario_atendio" label="Atendido por" placeholder="Sin asignar" options={opcionesUsuarios} />
        </div>
        {e && (
          <div className="flex justify-start border-t border-border pt-4">
            <Button
              variant="danger-ghost"
              size="sm"
              icon={Trash}
              onClick={() => {
                modal.cerrar()
                setEliminando(e)
              }}
            >
              Eliminar incidente
            </Button>
          </div>
        )}
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={<p>Se eliminará el incidente #{eliminando?.id_incidente}: “{eliminando?.descripcion}”.</p>}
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

function columnasTabla({ editable, onEditar, onEliminar }) {
  return [
    { key: 'id', header: '#', sortKey: 'id_incidente', cell: (i) => <span className="tabular text-muted">{i.id_incidente}</span> },
    { key: 'fecha', header: 'Fecha', sortKey: 'fecha', cell: (i) => <span className="tabular whitespace-nowrap">{fmtFechaHora(i.fecha)}</span> },
    {
      key: 'tipo',
      header: 'Tipo',
      sortKey: 'tipo',
      cell: (i) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <IconoTipoIncidente nombre={i.tipo} className="size-4 text-muted" />
          {i.tipo}
        </span>
      ),
    },
    { key: 'descripcion', header: 'Descripción', cell: (i) => <span className="line-clamp-2 max-w-md text-fg-2">{i.descripcion}</span> },
    { key: 'ubicacion', header: 'Ubicación', cell: (i) => <Ubicacion inc={i} /> },
    {
      key: 'prioridad',
      header: 'Prioridad',
      sortKey: 'prioridad',
      cell: (i) => {
        const p = estiloPrioridad(i.id_prioridad)
        return (
          <Badge tone={p.tone} icon={p.icon}>
            {i.prioridad}
          </Badge>
        )
      },
    },
    {
      key: 'estado',
      header: 'Estado',
      sortKey: 'estado',
      cell: (i) => {
        const s = estiloEstado(i.id_estado)
        return (
          <Badge tone={s.tone} icon={s.icon}>
            {i.estado}
          </Badge>
        )
      },
    },
    { key: 'atendio', header: 'Atendido por', cell: (i) => <PersonaCell persona={persona(i, 'atendio')} /> },
    editable && {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (i) => (
        <RowActions>
          <Button variant="ghost" size="icon-sm" onClick={() => onEditar(i)} aria-label="Editar" title="Editar">
            <Pencil className="size-4" />
          </Button>
          <Button variant="danger-ghost" size="icon-sm" onClick={() => onEliminar(i)} aria-label="Eliminar" title="Eliminar">
            <Trash className="size-4" />
          </Button>
        </RowActions>
      ),
    },
  ].filter(Boolean)
}

function Ubicacion({ inc }) {
  return inc.deposito ? (
    <span className="flex items-center gap-1.5 text-sm whitespace-nowrap">
      <Container className="size-3.5 text-muted" /> {inc.deposito}
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-sm whitespace-nowrap">
      <MapPin className="size-3.5 text-muted" /> {inc.sector}
    </span>
  )
}

/** Tablero Kanban: una columna por estado. Se arrastra una tarjeta para cambiar su estado. */
function Tablero({ estados, incidentes, cargando, editable, onMover, onAbrir }) {
  const [sobre, setSobre] = useState(null)

  if (cargando) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-96 rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {estados.map((estado) => {
        const tarjetas = (incidentes ?? []).filter((i) => i.id_estado === estado.id_estado)
        const s = estiloEstado(estado.id_estado)
        const Icono = s.icon
        return (
          <section
            key={estado.id_estado}
            onDragOver={(ev) => {
              if (!editable) return
              ev.preventDefault()
              setSobre(estado.id_estado)
            }}
            onDragLeave={() => setSobre(null)}
            onDrop={(ev) => {
              ev.preventDefault()
              setSobre(null)
              const idInc = Number(ev.dataTransfer.getData('text/plain'))
              const inc = incidentes?.find((i) => i.id_incidente === idInc)
              if (inc) onMover(inc, estado.id_estado)
            }}
            className={cn(
              'flex max-h-[calc(100dvh-16rem)] min-h-64 flex-col rounded-2xl border bg-surface-2/60 transition',
              sobre === estado.id_estado ? 'border-primary bg-primary-soft/50 ring-4 ring-primary/10' : 'border-border',
            )}
            aria-label={`Columna ${estado.nombre}`}
          >
            <header className="flex items-center gap-2 px-4 pt-4 pb-3">
              <span className="size-2.5 rounded-full" style={{ background: s.color }} />
              <Icono className="size-4 text-muted" />
              <h2 className="font-semibold text-fg">{estado.nombre}</h2>
              <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-border">{tarjetas.length}</span>
            </header>
            <div className="scroll-thin flex-1 space-y-2.5 overflow-y-auto px-3 pb-3">
              {tarjetas.length === 0 && (
                <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-xs text-muted">
                  {editable ? 'Arrastra tarjetas aquí' : 'Sin incidentes'}
                </p>
              )}
              {tarjetas.map((i) => (
                <TarjetaIncidente key={i.id_incidente} inc={i} editable={editable} onAbrir={() => onAbrir(i)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function TarjetaIncidente({ inc, editable, onAbrir }) {
  const p = estiloPrioridad(inc.id_prioridad)
  return (
    <article
      draggable={editable}
      onDragStart={(ev) => {
        ev.dataTransfer.setData('text/plain', String(inc.id_incidente))
        ev.dataTransfer.effectAllowed = 'move'
      }}
      onClick={onAbrir}
      onKeyDown={(ev) => ev.key === 'Enter' && onAbrir()}
      tabIndex={editable ? 0 : undefined}
      className={cn(
        'rounded-xl border border-border bg-surface p-3.5 shadow-xs transition',
        editable && 'cursor-grab hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing',
        inc.id_prioridad === 4 && 'border-l-4 border-l-red-500',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-fg">
          <IconoTipoIncidente nombre={inc.tipo} className="size-4 shrink-0 text-muted" />
          <span className="truncate">{inc.tipo}</span>
        </span>
        <Badge tone={p.tone} icon={p.icon}>
          {inc.prioridad}
        </Badge>
      </div>
      <p className="mt-2 line-clamp-3 text-sm text-fg-2">{inc.descripcion}</p>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
        <Ubicacion inc={inc} />
        <span className="shrink-0">#{inc.id_incidente}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted">
        <span title={fmtFechaHora(inc.fecha)}>{fmtRelativo(inc.fecha)}</span>
        <span className="flex items-center -space-x-1.5">
          <span title={`Reportó: ${nombreCompleto(persona(inc, 'creador'))}`}>
            <Avatar nombre={inc.creador_nombre} apellido={inc.creador_apellido} size="sm" className="ring-2 ring-surface" />
          </span>
          {inc.atendio_nombre && (
            <span title={`Atiende: ${nombreCompleto(persona(inc, 'atendio'))}`} className="relative">
              <Avatar nombre={inc.atendio_nombre} apellido={inc.atendio_apellido} size="sm" className="ring-2 ring-surface" />
              <Wrench className="absolute -right-1 -bottom-1 size-3 rounded-full bg-surface p-px text-primary" />
            </span>
          )}
        </span>
      </div>
    </article>
  )
}
