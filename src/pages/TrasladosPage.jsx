import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowLeftRight, ArrowRight, Download, Pencil, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { AvisoDeposito } from '@/components/AvisoDeposito'
import { DateRangeFilter, FilterBar, FilterSelect } from '@/components/Filters'
import { FormModal } from '@/components/form/FormModal'
import { NumberField, SelectField, TextField } from '@/components/form/fields'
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
import { aInputFechaHora, ahoraLocal, fmtEntero, fmtFechaHora, fmtVol } from '@/lib/format'
import { cantidad, fecha, id } from '@/lib/schemas'
import { nombreCompleto, persona } from '@/lib/utils'
import { traslados } from '@/services/crud'
import { exportarTraslados, listarTraslados, resumenTraslados } from '@/services/movimientos'

const schema = z
  .object({
    id_deposito_origen: id('Seleccione el depósito de origen'),
    id_deposito_destino: id('Seleccione el depósito de destino'),
    cantidad: cantidad('La cantidad'),
    fecha_hora: fecha('La fecha y hora'),
  })
  // Igual que el CHECK chk_traslado_depositos
  .refine((v) => v.id_deposito_origen !== v.id_deposito_destino, {
    path: ['id_deposito_destino'],
    message: 'El destino debe ser distinto del origen',
  })

const valoresIniciales = (t) =>
  t
    ? {
        id_deposito_origen: t.id_deposito_origen,
        id_deposito_destino: t.id_deposito_destino,
        cantidad: t.cantidad,
        fecha_hora: aInputFechaHora(t.fecha_hora),
      }
    : { id_deposito_origen: '', id_deposito_destino: '', cantidad: '', fecha_hora: ahoraLocal() }

const FILTROS_VACIOS = { desde: '', hasta: '', id_deposito_origen: '', id_deposito_destino: '' }

export default function TrasladosPage() {
  const { usuario, puedeEditar } = useAuth()
  const editable = puedeEditar('traslados')
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const tabla = useTableState({ sortKey: 'fecha_hora' })
  const filtrar = (cambios) => {
    setFiltros((f) => ({ ...f, ...cambios }))
    tabla.reiniciar()
  }
  const hayFiltros = Object.values(filtros).some(Boolean)

  const lista = useQuery({
    queryKey: ['traslados', 'lista', filtros, tabla.page, tabla.pageSize, tabla.sortKey, tabla.asc],
    queryFn: () => listarTraslados(filtros, tabla),
    placeholderData: keepPreviousData,
  })
  const resumen = useQuery({
    queryKey: ['traslados', 'resumen', filtros],
    queryFn: () => resumenTraslados(filtros),
    placeholderData: keepPreviousData,
  })
  const { data: depositos = [] } = useLookup('deposito')

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)
  const e = modal.editando

  const guardar = useMutacion(
    (v) =>
      e
        ? traslados.actualizar(e.id_traslado, v)
        : traslados.crear({ ...v, id_usuario: usuario.id_usuario }),
    { tablas: ['traslado_interno'], exito: e ? 'Traslado actualizado' : 'Traslado registrado', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((t) => traslados.eliminar(t.id_traslado), {
    tablas: ['traslado_interno'],
    exito: 'Traslado eliminado y stock revertido',
    onSuccess: () => setEliminando(null),
  })

  const exportar = async () => {
    try {
      const filas = await exportarTraslados(filtros)
      descargarCsv('traslados_internos', filas, [
        { header: 'ID', value: (t) => t.id_traslado },
        { header: 'Fecha y hora', value: (t) => t.fecha_hora.replace('T', ' ') },
        { header: 'Origen', value: (t) => t.origen },
        { header: 'Destino', value: (t) => t.destino },
        { header: 'Cantidad (m³)', value: (t) => t.cantidad },
        { header: 'Registrado por', value: (t) => nombreCompleto(persona(t, 'usuario')) },
      ])
      toast.success(`${filas.length} registros exportados`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const opcionesDep = opciones(depositos, 'id_deposito', 'nombre')
  const columnas = [
    { key: 'fecha', header: 'Fecha y hora', sortKey: 'fecha_hora', cell: (t) => <span className="tabular whitespace-nowrap">{fmtFechaHora(t.fecha_hora)}</span> },
    {
      key: 'ruta',
      header: 'Origen → destino',
      sortKey: 'origen',
      cell: (t) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{t.origen}</span>
          <ArrowRight className="size-4 text-muted" />
          <span className="font-medium">{t.destino}</span>
        </span>
      ),
    },
    { key: 'cantidad', header: 'Cantidad', sortKey: 'cantidad', align: 'right', cell: (t) => <span className="tabular font-semibold">{fmtVol(t.cantidad)}</span> },
    { key: 'usuario', header: 'Registrado por', cell: (t) => <PersonaCell persona={persona(t, 'usuario')} /> },
    editable && {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (t) => (
        <RowActions>
          <Button variant="ghost" size="icon-sm" onClick={() => modal.abrir(t)} aria-label="Editar" title="Editar">
            <Pencil className="size-4" />
          </Button>
          <Button variant="danger-ghost" size="icon-sm" onClick={() => setEliminando(t)} aria-label="Eliminar" title="Eliminar">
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
        title="Traslados internos"
        description="Movimientos de agua entre depósitos (por ejemplo, de una planta a un tanque de barrio)."
        icon={ArrowLeftRight}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportar}>
              Exportar CSV
            </Button>
            {editable && (
              <Button icon={Plus} onClick={() => modal.abrir()}>
                Registrar traslado
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Volumen trasladado" value={fmtVol(r?.volumen_total)} detail={hayFiltros ? 'Según los filtros aplicados' : 'Histórico total'} loading={resumen.isPending} />
        <StatCard label="Traslados" value={fmtEntero(r?.registros)} loading={resumen.isPending} />
        <StatCard label="Promedio por traslado" value={fmtVol(r?.volumen_promedio)} loading={resumen.isPending} />
      </div>

      <Card>
        <FilterBar hayFiltros={hayFiltros} onClear={() => filtrar(FILTROS_VACIOS)}>
          <DateRangeFilter desde={filtros.desde} hasta={filtros.hasta} onChange={filtrar} />
          <FilterSelect label="Origen" value={filtros.id_deposito_origen} onChange={(v) => filtrar({ id_deposito_origen: v })} options={opcionesDep} />
          <FilterSelect label="Destino" value={filtros.id_deposito_destino} onChange={(v) => filtrar({ id_deposito_destino: v })} options={opcionesDep} />
        </FilterBar>
        {lista.error ? (
          <ErrorState error={lista.error} onRetry={lista.refetch} />
        ) : (
          <>
            <DataTable
              columns={columnas}
              rows={lista.data?.rows}
              rowKey={(t) => t.id_traslado}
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
        title={e ? `Editar traslado #${e.id_traslado}` : 'Registrar traslado interno'}
        description="Un solo trigger resta del origen y suma al destino dentro de la misma transacción."
        icon={ArrowLeftRight}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
        size="lg"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="id_deposito_origen"
            label="Depósito de origen"
            required
            options={opciones(depositos, 'id_deposito', 'nombre', { soloActivos: true, incluir: e?.id_deposito_origen })}
          />
          <SelectField
            name="id_deposito_destino"
            label="Depósito de destino"
            required
            options={opciones(depositos, 'id_deposito', 'nombre', { soloActivos: true, incluir: e?.id_deposito_destino })}
          />
          <AvisoDeposito
            depositos={depositos}
            campoDeposito="id_deposito_origen"
            campoCantidad="cantidad"
            modo="salida"
            original={e && { idDeposito: e.id_deposito_origen, cantidad: e.cantidad }}
          />
          <AvisoDeposito
            depositos={depositos}
            campoDeposito="id_deposito_destino"
            campoCantidad="cantidad"
            modo="entrada"
            original={e && { idDeposito: e.id_deposito_destino, cantidad: e.cantidad }}
          />
          <NumberField name="cantidad" label="Cantidad" suffix="m³" required />
          <TextField name="fecha_hora" type="datetime-local" label="Fecha y hora" required />
        </div>
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará el traslado de <b className="text-fg">{fmtVol(eliminando?.cantidad)}</b> de {eliminando?.origen} a{' '}
            {eliminando?.destino}. El trigger devolverá el agua al origen.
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
