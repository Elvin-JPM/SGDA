import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarClock, Download, Pencil, Plus, Trash, TriangleExclamationPoint, Waypoints } from 'lucide-react'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { AvisoDeposito } from '@/components/AvisoDeposito'
import { DateRangeFilter, FilterBar, FilterSelect } from '@/components/Filters'
import { FormModal } from '@/components/form/FormModal'
import { NumberField, SelectField, TextField } from '@/components/form/fields'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, Pagination, RowActions } from '@/components/ui/DataTable'
import { ErrorState, PersonaCell } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { useFormModal } from '@/hooks/useFormModal'
import { opciones, useLookup } from '@/hooks/useLookup'
import { useMutacion } from '@/hooks/useMutacion'
import { useTableState } from '@/hooks/useTableState'
import { descargarCsv } from '@/lib/csv'
import { errorMessage } from '@/lib/errors'
import { aInputHora, DIAS, diaSemana, fmtDuracion, fmtEntero, fmtFecha, fmtHora, fmtVol, hoyISO } from '@/lib/format'
import { cantidad, fecha, hora, horaMayor, id } from '@/lib/schemas'
import { nombreCompleto, persona } from '@/lib/utils'
import { distribuciones } from '@/services/crud'
import { exportarDistribuciones, listarDistribuciones, resumenDistribuciones } from '@/services/movimientos'

const schema = z
  .object({
    id_sector: id('Seleccione el sector'),
    id_deposito: id('Seleccione el depósito'),
    fecha: fecha(),
    hora_inicio: hora('La hora de inicio'),
    hora_fin: hora('La hora de fin'),
    volumen: cantidad('El volumen'),
  })
  // Igual que el CHECK chk_distribucion_horas
  .refine((v) => horaMayor(v.hora_fin, v.hora_inicio), { path: ['hora_fin'], message: 'Debe ser posterior a la hora de inicio' })

const valoresIniciales = (d, extra) =>
  d
    ? {
        id_sector: d.id_sector,
        id_deposito: d.id_deposito,
        fecha: d.fecha,
        hora_inicio: aInputHora(d.hora_inicio),
        hora_fin: aInputHora(d.hora_fin),
        volumen: d.volumen,
      }
    : { id_sector: extra?.id_sector ?? '', id_deposito: '', fecha: hoyISO(), hora_inicio: '', hora_fin: '', volumen: '' }

const FILTROS_VACIOS = { desde: '', hasta: '', id_sector: '', id_deposito: '' }

/** Sugiere el horario programado del sector para el día elegido (horario_suministro). */
function AvisoHorario({ horarios }) {
  const { setValue } = useFormContext()
  const idSector = useWatch({ name: 'id_sector' })
  const dia = useWatch({ name: 'fecha' })
  if (!idSector || !dia) return null

  const nDia = diaSemana(dia)
  const delDia = horarios.filter((h) => String(h.id_sector) === String(idSector) && h.dia_semana === nDia && h.activo)

  if (!delDia.length) {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 sm:col-span-2 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        <TriangleExclamationPoint className="mt-px size-3.5 shrink-0" />
        Este sector no tiene horario de suministro programado los {DIAS[nDia].toLowerCase()}. Puedes registrarlo igualmente.
      </p>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 sm:col-span-2 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
      <CalendarClock className="size-3.5" />
      Horario programado ({DIAS[nDia]}):
      {delDia.map((h) => (
        <button
          key={h.id_horario}
          type="button"
          className="cursor-pointer rounded-lg bg-white px-2 py-1 font-semibold text-sky-700 shadow-xs ring-1 ring-sky-200 hover:bg-sky-100 dark:bg-sky-950 dark:text-sky-200 dark:ring-sky-500/30"
          onClick={() => {
            setValue('hora_inicio', aInputHora(h.hora_inicio), { shouldValidate: true })
            setValue('hora_fin', aInputHora(h.hora_fin), { shouldValidate: true })
          }}
          title="Usar este horario"
        >
          {fmtHora(h.hora_inicio)} – {fmtHora(h.hora_fin)}
        </button>
      ))}
    </div>
  )
}

export default function DistribucionPage() {
  const { usuario, puedeEditar } = useAuth()
  const editable = puedeEditar('distribucion')
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const tabla = useTableState({ sortKey: 'fecha' })
  const filtrar = (cambios) => {
    setFiltros((f) => ({ ...f, ...cambios }))
    tabla.reiniciar()
  }
  const hayFiltros = Object.values(filtros).some(Boolean)

  const lista = useQuery({
    queryKey: ['distribucion', 'lista', filtros, tabla.page, tabla.pageSize, tabla.sortKey, tabla.asc],
    queryFn: () => listarDistribuciones(filtros, tabla),
    placeholderData: keepPreviousData,
  })
  const resumen = useQuery({
    queryKey: ['distribucion', 'resumen', filtros],
    queryFn: () => resumenDistribuciones(filtros),
    placeholderData: keepPreviousData,
  })
  const { data: depositos = [] } = useLookup('deposito')
  const { data: sectores = [] } = useLookup('sector')
  const { data: horarios = [] } = useLookup('horario_suministro')

  // Si el usuario es responsable de un sector, se preselecciona al registrar
  const miSector = sectores.find((s) => s.id_responsable === usuario.id_usuario)

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)
  const e = modal.editando

  const guardar = useMutacion(
    (v) =>
      e
        ? distribuciones.actualizar(e.id_distribucion, v)
        : distribuciones.crear({ ...v, id_usuario: usuario.id_usuario }),
    { tablas: ['distribucion'], exito: e ? 'Distribución actualizada' : 'Distribución registrada', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((d) => distribuciones.eliminar(d.id_distribucion), {
    tablas: ['distribucion'],
    exito: 'Distribución eliminada y stock revertido',
    onSuccess: () => setEliminando(null),
  })

  const exportar = async () => {
    try {
      const filas = await exportarDistribuciones(filtros)
      descargarCsv('distribucion', filas, [
        { header: 'ID', value: (d) => d.id_distribucion },
        { header: 'Fecha', value: (d) => d.fecha },
        { header: 'Hora inicio', value: (d) => fmtHora(d.hora_inicio) },
        { header: 'Hora fin', value: (d) => fmtHora(d.hora_fin) },
        { header: 'Sector', value: (d) => d.sector },
        { header: 'Depósito', value: (d) => d.deposito },
        { header: 'Volumen (m³)', value: (d) => d.volumen },
        { header: 'Registrado por', value: (d) => nombreCompleto(persona(d, 'usuario')) },
      ])
      toast.success(`${filas.length} registros exportados`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const columnas = [
    { key: 'fecha', header: 'Fecha', sortKey: 'fecha', cell: (d) => <span className="tabular whitespace-nowrap">{fmtFecha(d.fecha)}</span> },
    {
      key: 'horario',
      header: 'Horario',
      cell: (d) => (
        <span className="tabular whitespace-nowrap">
          {fmtHora(d.hora_inicio)} – {fmtHora(d.hora_fin)} <span className="text-xs text-muted">({fmtDuracion(d.hora_inicio, d.hora_fin)})</span>
        </span>
      ),
    },
    { key: 'sector', header: 'Sector', sortKey: 'sector', cell: (d) => <Badge tone="violet">{d.sector}</Badge> },
    { key: 'deposito', header: 'Depósito', sortKey: 'deposito', cell: (d) => d.deposito },
    { key: 'volumen', header: 'Volumen', sortKey: 'volumen', align: 'right', cell: (d) => <span className="tabular font-semibold">{fmtVol(d.volumen)}</span> },
    { key: 'usuario', header: 'Registrado por', cell: (d) => <PersonaCell persona={persona(d, 'usuario')} /> },
    editable && {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (d) => (
        <RowActions>
          <Button variant="ghost" size="icon-sm" onClick={() => modal.abrir(d)} aria-label="Editar" title="Editar">
            <Pencil className="size-4" />
          </Button>
          <Button variant="danger-ghost" size="icon-sm" onClick={() => setEliminando(d)} aria-label="Eliminar" title="Eliminar">
            <Trash className="size-4" />
          </Button>
        </RowActions>
      ),
    },
  ].filter(Boolean)

  const r = resumen.data
  return (
    <>
      <PageHeader
        title="Distribución"
        description="Agua entregada desde los depósitos a cada sector de la ciudad."
        icon={Waypoints}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportar}>
              Exportar CSV
            </Button>
            {editable && (
              <Button icon={Plus} onClick={() => modal.abrir(null, { id_sector: miSector?.id_sector })}>
                Registrar distribución
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Volumen distribuido" value={fmtVol(r?.volumen_total)} detail={hayFiltros ? 'Según los filtros aplicados' : 'Histórico total'} loading={resumen.isPending} />
        <StatCard label="Jornadas de distribución" value={fmtEntero(r?.registros)} loading={resumen.isPending} />
        <StatCard label="Promedio por jornada" value={fmtVol(r?.volumen_promedio)} loading={resumen.isPending} />
      </div>

      <Card>
        <FilterBar hayFiltros={hayFiltros} onClear={() => filtrar(FILTROS_VACIOS)}>
          <DateRangeFilter desde={filtros.desde} hasta={filtros.hasta} onChange={filtrar} />
          <FilterSelect label="Sector" value={filtros.id_sector} onChange={(v) => filtrar({ id_sector: v })} options={opciones(sectores, 'id_sector', 'nombre')} />
          <FilterSelect label="Depósito" value={filtros.id_deposito} onChange={(v) => filtrar({ id_deposito: v })} options={opciones(depositos, 'id_deposito', 'nombre')} />
          {miSector && (
            <Button variant="secondary" size="sm" className="mb-1" onClick={() => filtrar({ id_sector: String(miSector.id_sector) })}>
              Mi sector
            </Button>
          )}
        </FilterBar>
        {lista.error ? (
          <ErrorState error={lista.error} onRetry={lista.refetch} />
        ) : (
          <>
            <DataTable
              columns={columnas}
              rows={lista.data?.rows}
              rowKey={(d) => d.id_distribucion}
              loading={lista.isPending}
              fetching={lista.isFetching}
              sort={tabla}
              onSort={tabla.ordenar}
            />
            <Pagination page={tabla.page} pageSize={tabla.pageSize} total={lista.data?.total ?? 0} onPageChange={tabla.setPage} onPageSizeChange={tabla.setPageSize} />
          </>
        )}
      </Card>

      <FormModal
        open={modal.abierto}
        onClose={modal.cerrar}
        title={e ? `Editar distribución #${e.id_distribucion}` : 'Registrar distribución'}
        description="El volumen se descuenta del depósito automáticamente (trigger)."
        icon={Waypoints}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
        size="lg"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="id_sector"
            label="Sector"
            required
            options={opciones(sectores, 'id_sector', 'nombre', { soloActivos: true, incluir: e?.id_sector })}
          />
          <TextField name="fecha" type="date" label="Fecha" required />
          <AvisoHorario horarios={horarios} />
          <TextField name="hora_inicio" type="time" label="Hora de inicio" required />
          <TextField name="hora_fin" type="time" label="Hora de fin" required />
          <SelectField
            name="id_deposito"
            label="Depósito de origen"
            required
            className="sm:col-span-2"
            options={opciones(depositos, 'id_deposito', 'nombre', { soloActivos: true, incluir: e?.id_deposito })}
          />
          <AvisoDeposito
            depositos={depositos}
            campoDeposito="id_deposito"
            campoCantidad="volumen"
            modo="salida"
            original={e && { idDeposito: e.id_deposito, cantidad: e.volumen }}
          />
          <NumberField name="volumen" label="Volumen" suffix="m³" required className="sm:col-span-2" />
        </div>
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará la distribución de <b className="text-fg">{fmtVol(eliminando?.volumen)}</b> a {eliminando?.sector} del{' '}
            {fmtFecha(eliminando?.fecha)}. El volumen regresará al depósito.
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
