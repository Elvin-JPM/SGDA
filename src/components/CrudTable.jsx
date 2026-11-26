import { useQuery } from '@tanstack/react-query'
import { Pencil, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormModal } from '@/components/form/FormModal'
import { SwitchField, TextareaField, TextField } from '@/components/form/fields'
import { EstadoActivo } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable, RowActions } from '@/components/ui/DataTable'
import { ErrorState, Switch } from '@/components/ui/Misc'
import { SearchInput } from '@/components/Filters'
import { useFormModal } from '@/hooks/useFormModal'
import { useMutacion } from '@/hooks/useMutacion'
import { errorMessage } from '@/lib/errors'

/**
 * Tabla CRUD genérica configurable (ver src/config/crud.jsx).
 * config.servicio tiene los cuatro endpoints de la tabla (services/crud.js):
 * api_<tabla>_listar (SELECT), _crear (INSERT), _actualizar (UPDATE) y _eliminar (DELETE).
 */
export function CrudTable({ config, editable, columnasExtra = [] }) {
  const { tabla, pk, servicio, singular, columnas, campos, schema, valoresIniciales, buscarEn = ['nombre'], icon, campoActivo, genero = 'o' } = config

  const consulta = useQuery({ queryKey: ['crud', tabla], queryFn: () => servicio.listar() })
  const [busqueda, setBusqueda] = useState('')
  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)

  const guardar = useMutacion(
    (v) => (modal.editando ? servicio.actualizar(modal.editando[pk], v) : servicio.crear(v)),
    {
      tablas: [tabla],
      exito: modal.editando ? `${singular} actualizad${genero}` : `${singular} cread${genero}`,
      onSuccess: modal.cerrar,
    },
  )
  const borrar = useMutacion((f) => servicio.eliminar(f[pk]), {
    tablas: [tabla],
    exito: `${singular} eliminad${genero}`,
    onSuccess: () => setEliminando(null),
  })
  // El endpoint de actualizar recibe todos los campos: se reenvía la fila con el cambio
  const alternar = useMutacion(({ fila, valor }) => servicio.actualizar(fila[pk], { ...valoresIniciales(fila), [campoActivo]: valor }), {
    tablas: [tabla],
    exito: (_d, { valor }) => (valor ? `${singular} activad${genero}` : `${singular} desactivad${genero}`),
  })

  const texto = busqueda.trim().toLowerCase()
  const filas = (consulta.data ?? []).filter(
    (f) => !texto || buscarEn.some((k) => String(f[k] ?? '').toLowerCase().includes(texto)),
  )

  const cols = [
    { key: pk, header: 'ID', cell: (f) => <span className="tabular text-muted">{f[pk]}</span>, className: 'w-16' },
    ...columnas,
    ...columnasExtra,
    campoActivo && {
      key: campoActivo,
      header: 'Estado',
      cell: (f) =>
        editable ? (
          <Switch
            checked={f[campoActivo]}
            label={f[campoActivo] ? 'Activ' + genero : 'Inactiv' + genero}
            onChange={(valor) => alternar.mutate({ fila: f, valor }, { onError: (e) => toast.error(errorMessage(e)) })}
          />
        ) : (
          <EstadoActivo activo={f[campoActivo]} si={'Activ' + genero} no={'Inactiv' + genero} />
        ),
    },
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

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border p-4">
        <SearchInput value={busqueda} onChange={setBusqueda} placeholder={`Buscar ${singular.toLowerCase()}…`} className="max-w-sm" />
        {editable && (
          <Button icon={Plus} onClick={() => modal.abrir()}>
            Nuev{genero} {singular.toLowerCase()}
          </Button>
        )}
      </div>

      {consulta.error ? (
        <ErrorState error={consulta.error} onRetry={consulta.refetch} />
      ) : (
        <DataTable columns={cols} rows={filas} rowKey={(f) => f[pk]} loading={consulta.isPending} />
      )}
      <p className="px-4 py-3 text-sm text-muted">{filas.length} registros</p>

      <FormModal
        open={modal.abierto}
        onClose={modal.cerrar}
        title={modal.editando ? `Editar ${singular.toLowerCase()}` : `Nuev${genero} ${singular.toLowerCase()}`}
        icon={icon}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
      >
        {campos.map((c) =>
          c.tipo === 'textarea' ? (
            <TextareaField key={c.name} name={c.name} label={c.label} required={c.required} maxLength={c.max} placeholder={c.placeholder} />
          ) : c.tipo === 'switch' ? (
            <SwitchField key={c.name} name={c.name} label={c.label} description={c.descripcion} />
          ) : (
            <TextField key={c.name} name={c.name} label={c.label} required={c.required} maxLength={c.max} placeholder={c.placeholder} />
          ),
        )}
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará <b className="text-fg">{eliminando?.nombre}</b>. Si está en uso por otros registros, la base de datos lo impedirá
            (llave foránea).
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
    </Card>
  )
}
