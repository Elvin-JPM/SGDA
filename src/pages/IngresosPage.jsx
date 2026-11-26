import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDownToLine, Download, Pencil, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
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
import { aInputFechaHora, ahoraLocal, fmtEntero, fmtFechaHora, fmtVol } from '@/lib/format'
import { cantidad, fecha, id } from '@/lib/schemas'
import { nombreCompleto, persona } from '@/lib/utils'
import { ingresos } from '@/services/crud'
import { exportarIngresos, listarIngresos, resumenIngresos } from '@/services/movimientos'

const schema = z.object({
  id_fuente: id('Seleccione la fuente'),
  id_medio_transporte: id('Seleccione el medio de transporte'),
  id_deposito: id('Seleccione el depósito'),
  volumen: cantidad('El volumen'),
  fecha_hora: fecha('La fecha y hora'),
})

const valoresIniciales = (f) =>
  f
    ? {
        id_fuente: f.id_fuente,
        id_medio_transporte: f.id_medio_transporte,
        id_deposito: f.id_deposito,
        volumen: f.volumen,
        fecha_hora: aInputFechaHora(f.fecha_hora),
      }
    : { id_fuente: '', id_medio_transporte: '', id_deposito: '', volumen: '', fecha_hora: ahoraLocal() }

const FILTROS_VACIOS = { desde: '', hasta: '', id_fuente: '', id_deposito: '', id_medio_transporte: '' }

export default function IngresosPage() {
  const { usuario, puedeEditar } = useAuth()
  const editable = puedeEditar('ingresos')
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const tabla = useTableState({ sortKey: 'fecha_hora' })
  const filtrar = (cambios) => {
    setFiltros((f) => ({ ...f, ...cambios }))
    tabla.reiniciar()
  }
  const hayFiltros = Object.values(filtros).some(Boolean)

  const lista = useQuery({
    queryKey: ['ingresos', 'lista', filtros, tabla.page, tabla.pageSize, tabla.sortKey, tabla.asc],
    queryFn: () => listarIngresos(filtros, tabla),
    placeholderData: keepPreviousData,
  })
  const resumen = useQuery({
    queryKey: ['ingresos', 'resumen', filtros],
    queryFn: () => resumenIngresos(filtros),
    placeholderData: keepPreviousData,
  })

  const { data: fuentes = [] } = useLookup('fuente')
  const { data: medios = [] } = useLookup('medio_transporte')
  const { data: depositos = [] } = useLookup('deposito')

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)

  const guardar = useMutacion(
    (v) =>
      modal.editando
        ? ingresos.actualizar(modal.editando.id_ingreso, v)
        : ingresos.crear({ ...v, id_usuario: usuario.id_usuario }),
    { tablas: ['ingreso_agua'], exito: modal.editando ? 'Ingreso actualizado' : 'Ingreso registrado', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((f) => ingresos.eliminar(f.id_ingreso), {
    tablas: ['ingreso_agua'],
    exito: 'Ingreso eliminado y stock revertido',
    onSuccess: () => setEliminando(null),
  })

  const exportar = async () => {
    try {
      const filas = await exportarIngresos(filtros)
      descargarCsv('ingresos_agua', filas, [
        { header: 'ID', value: (f) => f.id_ingreso },
        { header: 'Fecha y hora', value: (f) => f.fecha_hora.replace('T', ' ') },
        { header: 'Fuente', value: (f) => f.fuente },
        { header: 'Depósito', value: (f) => f.deposito },
        { header: 'Medio de transporte', value: (f) => f.medio_transporte },
        { header: 'Volumen (m³)', value: (f) => f.volumen },
        { header: 'Registrado por', value: (f) => nombreCompleto(persona(f, 'usuario')) },
      ])
      toast.success(`${filas.length} registros exportados`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const columnas = [
    { key: 'fecha', header: 'Fecha y hora', sortKey: 'fecha_hora', cell: (f) => <span className="tabular whitespace-nowrap">{fmtFechaHora(f.fecha_hora)}</span> },
    { key: 'fuente', header: 'Fuente', sortKey: 'fuente', cell: (f) => <span className="font-medium">{f.fuente}</span> },
    { key: 'deposito', header: 'Depósito', sortKey: 'deposito', cell: (f) => f.deposito },
    { key: 'medio', header: 'Medio', cell: (f) => <Badge tone="cyan">{f.medio_transporte}</Badge> },
    { key: 'volumen', header: 'Volumen', sortKey: 'volumen', align: 'right', cell: (f) => <span className="tabular font-semibold">{fmtVol(f.volumen)}</span> },
    { key: 'usuario', header: 'Registrado por', cell: (f) => <PersonaCell persona={persona(f, 'usuario')} /> },
    editable && {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (f) => (
        <RowActions>
          <Button variant="ghost" size="icon-sm" onClick={() => modal.abrir(f)} aria-label="Editar" title="Editar">
            <Pencil className="size-4" />
          </Button>
          <Button variant="danger-ghost" size="icon-sm" onClick={() => setEliminando(f)} aria-label="Eliminar" title="Eliminar">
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
        title="Ingresos de agua"
        description="Agua que entra a los depósitos desde las fuentes de abastecimiento."
        icon={ArrowDownToLine}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportar}>
              Exportar CSV
            </Button>
            {editable && (
              <Button icon={Plus} onClick={() => modal.abrir()}>
                Registrar ingreso
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Volumen ingresado" value={fmtVol(r?.volumen_total)} detail={hayFiltros ? 'Según los filtros aplicados' : 'Histórico total'} loading={resumen.isPending} />
        <StatCard label="Registros" value={fmtEntero(r?.registros)} loading={resumen.isPending} />
        <StatCard label="Promedio por ingreso" value={fmtVol(r?.volumen_promedio)} loading={resumen.isPending} />
      </div>

      <Card>
        <FilterBar hayFiltros={hayFiltros} onClear={() => filtrar(FILTROS_VACIOS)}>
          <DateRangeFilter desde={filtros.desde} hasta={filtros.hasta} onChange={filtrar} />
          <FilterSelect label="Fuente" value={filtros.id_fuente} onChange={(v) => filtrar({ id_fuente: v })} options={opciones(fuentes, 'id_fuente', 'nombre')} />
          <FilterSelect label="Depósito" value={filtros.id_deposito} onChange={(v) => filtrar({ id_deposito: v })} options={opciones(depositos, 'id_deposito', 'nombre')} />
          <FilterSelect
            label="Medio de transporte"
            value={filtros.id_medio_transporte}
            onChange={(v) => filtrar({ id_medio_transporte: v })}
            options={opciones(medios, 'id_medio_transporte', 'nombre')}
          />
        </FilterBar>
        {lista.error ? (
          <ErrorState error={lista.error} onRetry={lista.refetch} />
        ) : (
          <>
            <DataTable
              columns={columnas}
              rows={lista.data?.rows}
              rowKey={(f) => f.id_ingreso}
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
        title={modal.editando ? `Editar ingreso #${modal.editando.id_ingreso}` : 'Registrar ingreso de agua'}
        description="El nivel del depósito se actualiza automáticamente con un trigger de la base de datos."
        icon={ArrowDownToLine}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
        size="lg"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            name="id_fuente"
            label="Fuente"
            required
            options={opciones(fuentes, 'id_fuente', 'nombre', { soloActivos: true, incluir: modal.editando?.id_fuente })}
          />
          <SelectField
            name="id_medio_transporte"
            label="Medio de transporte"
            required
            options={opciones(medios, 'id_medio_transporte', 'nombre', { soloActivos: true, incluir: modal.editando?.id_medio_transporte })}
          />
          <SelectField
            name="id_deposito"
            label="Depósito destino"
            required
            className="sm:col-span-2"
            options={opciones(depositos, 'id_deposito', 'nombre', { soloActivos: true, incluir: modal.editando?.id_deposito })}
          />
          <AvisoDeposito
            depositos={depositos}
            campoDeposito="id_deposito"
            campoCantidad="volumen"
            modo="entrada"
            original={modal.editando && { idDeposito: modal.editando.id_deposito, cantidad: modal.editando.volumen }}
          />
          <NumberField name="volumen" label="Volumen" suffix="m³" required />
          <TextField name="fecha_hora" type="datetime-local" label="Fecha y hora" required />
        </div>
        {modal.editando && (
          <p className="text-xs text-muted">Registrado por {nombreCompleto(persona(modal.editando, 'usuario'))}.</p>
        )}
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará el ingreso de <b className="text-fg">{fmtVol(eliminando?.volumen)}</b> en {eliminando?.deposito}. El trigger
            restará ese volumen del depósito.
          </p>
        }
        onConfirm={() =>
          borrar.mutate(eliminando, {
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
