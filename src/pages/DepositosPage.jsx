import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ClockArrowDown,
  Container,
  MapPin,
  Pencil,
  Plus,
  Trash,
  TriangleExclamationPoint,
  Waypoints,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { FormModal } from '@/components/form/FormModal'
import { NumberField, SwitchField, TextField } from '@/components/form/fields'
import { TankGauge } from '@/components/TankGauge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/Misc'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Meter } from '@/components/ui/StatCard'
import { useFormModal } from '@/hooks/useFormModal'
import { useMutacion } from '@/hooks/useMutacion'
import { errorMessage } from '@/lib/errors'
import { fmtFechaHora, fmtPct, fmtRelativo, fmtVol, fmtVolCompacto } from '@/lib/format'
import { cantidad, texto, textoOpcional } from '@/lib/schemas'
import { cn, nombreCompleto, persona, sumar } from '@/lib/utils'
import { nivelDeposito } from '@/lib/visual'
import { depositos as servicioDepositos } from '@/services/crud'
import { listarEstadoDepositos } from '@/services/infraestructura'
import { movimientosDeDeposito } from '@/services/movimientos'

const schema = z
  .object({
    nombre: texto('El nombre', 100),
    ubicacion: textoOpcional(200),
    capacidad_maxima: cantidad('La capacidad máxima'),
    cantidad_actual: z.coerce.number({ error: 'Ingrese un número válido' }).min(0, 'No puede ser negativa'),
    activo: z.boolean(),
  })
  // Igual que el CHECK chk_deposito_cantidad
  .refine((v) => v.cantidad_actual <= v.capacidad_maxima, {
    path: ['cantidad_actual'],
    message: 'No puede superar la capacidad máxima',
  })

const valoresIniciales = (d) =>
  d
    ? {
        nombre: d.nombre,
        ubicacion: d.ubicacion ?? '',
        capacidad_maxima: d.capacidad_maxima,
        cantidad_actual: d.cantidad_actual,
        activo: d.activo,
      }
    : { nombre: '', ubicacion: '', capacidad_maxima: '', cantidad_actual: 0, activo: true }

export default function DepositosPage() {
  const { puedeEditar } = useAuth()
  const editable = puedeEditar('depositos')
  const consulta = useQuery({ queryKey: ['depositos', 'estado'], queryFn: listarEstadoDepositos })
  const depositos = consulta.data ?? []

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)
  const [detalle, setDetalle] = useState(null)

  const guardar = useMutacion(
    (v) => (modal.editando ? servicioDepositos.actualizar(modal.editando.id_deposito, v) : servicioDepositos.crear(v)),
    { tablas: ['deposito'], exito: modal.editando ? 'Depósito actualizado' : 'Depósito creado', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((d) => servicioDepositos.eliminar(d.id_deposito), {
    tablas: ['deposito'],
    exito: 'Depósito eliminado',
    onSuccess: () => setEliminando(null),
  })

  const activos = depositos.filter((d) => d.activo)
  const total = sumar(activos, 'cantidad_actual')
  const capacidad = sumar(activos, 'capacidad_maxima')
  const alertas = activos.filter((d) => ['bajo', 'critico'].includes(nivelDeposito(d.porcentaje).clave)).length

  return (
    <>
      <PageHeader
        title="Depósitos"
        description="Tanques de almacenamiento y su nivel actual. El nivel cambia automáticamente con cada movimiento."
        icon={Container}
        actions={editable && <Button icon={Plus} onClick={() => modal.abrir()}>Nuevo depósito</Button>}
      />

      <Card className="mb-6 grid gap-6 p-5 sm:grid-cols-3">
        <div>
          <p className="text-sm text-muted">Almacenado en depósitos activos</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-fg">{fmtVol(total)}</p>
          <Meter value={capacidad ? (total / capacidad) * 100 : 0} className="mt-3" label="Capacidad total utilizada" />
          <p className="mt-1 text-xs text-muted">{fmtPct(capacidad ? (total / capacidad) * 100 : 0)} de {fmtVol(capacidad)}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Espacio libre total</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-fg">{fmtVol(capacidad - total)}</p>
          <p className="mt-1 text-xs text-muted">{activos.length} depósitos activos</p>
        </div>
        <div>
          <p className="text-sm text-muted">Depósitos con nivel bajo o crítico</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-fg">
            {alertas}
            {alertas > 0 && <TriangleExclamationPoint className="size-5 text-amber-500" />}
          </p>
          <p className="mt-1 text-xs text-muted">Bajo: menos de 40 % · Crítico: menos de 20 %</p>
        </div>
      </Card>

      {consulta.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-96 rounded-2xl" />
          ))}
        </div>
      ) : consulta.error ? (
        <Card>
          <ErrorState error={consulta.error} onRetry={consulta.refetch} />
        </Card>
      ) : !depositos.length ? (
        <Card>
          <EmptyState icon={Container} title="No hay depósitos registrados" />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {depositos.map((d) => (
            <DepositoCard
              key={d.id_deposito}
              d={d}
              editable={editable}
              onEditar={() => modal.abrir(d)}
              onEliminar={() => setEliminando(d)}
              onDetalle={() => setDetalle(d)}
            />
          ))}
        </div>
      )}

      <FormModal
        open={modal.abierto}
        onClose={modal.cerrar}
        title={modal.editando ? 'Editar depósito' : 'Nuevo depósito'}
        icon={Container}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
      >
        <TextField name="nombre" label="Nombre" required maxLength={100} placeholder="Tanque …" />
        <TextField name="ubicacion" label="Ubicación" maxLength={200} placeholder="Tegucigalpa, M.D.C." />
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField name="capacidad_maxima" label="Capacidad máxima" suffix="m³" required />
          <NumberField
            name="cantidad_actual"
            label="Cantidad actual"
            suffix="m³"
            hint={modal.editando ? 'Ajuste manual del inventario' : 'Stock inicial del depósito'}
          />
        </div>
        <SwitchField name="activo" label="Depósito activo" description="Los depósitos inactivos no aparecen al registrar movimientos." />
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará el depósito <b className="text-fg">{eliminando?.nombre}</b>. Si tiene movimientos registrados, la base de datos lo
            impedirá.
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

      <DetalleDeposito deposito={detalle} onClose={() => setDetalle(null)} />
    </>
  )
}

function DepositoCard({ d, editable, onEditar, onEliminar, onDetalle }) {
  const nivel = nivelDeposito(d.porcentaje)
  const Icono = nivel.icon
  const stats = [
    { label: 'Ingresado', valor: d.total_ingresado, icon: ArrowDownToLine },
    { label: 'Distribuido', valor: d.total_distribuido, icon: Waypoints },
    { label: 'Traslado entrante', valor: d.total_traslado_entrada, icon: ArrowLeftRight },
    { label: 'Traslado saliente', valor: d.total_traslado_salida, icon: ArrowLeftRight },
  ]

  return (
    <Card className={cn('flex flex-col p-5 transition hover:shadow-md', !d.activo && 'opacity-60')}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-fg">{d.nombre}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted">
            <MapPin className="size-3.5 shrink-0" /> {d.ubicacion ?? 'Sin ubicación'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!d.activo && <Badge>Inactivo</Badge>}
          <Badge tone={nivel.tone} icon={Icono}>
            {nivel.etiqueta}
          </Badge>
        </div>
      </div>

      <div className="mt-4 flex gap-4">
        <TankGauge porcentaje={d.porcentaje} className="w-28 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-3">
          <div>
            <p className="text-xs text-muted">Cantidad actual</p>
            <p className="tabular text-lg font-semibold text-fg">{fmtVol(d.cantidad_actual)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Capacidad</p>
            <p className="tabular text-sm font-medium text-fg">{fmtVol(d.capacidad_maxima)}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Espacio libre</p>
            <p className="tabular text-sm font-medium text-fg">{fmtVol(d.espacio_libre)}</p>
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2">
        {stats.map(({ label, valor, icon: I }) => (
          <div key={label} className="rounded-xl bg-surface-2 px-3 py-2">
            <dt className="flex items-center gap-1 text-[11px] text-muted">
              <I className="size-3" /> {label}
            </dt>
            <dd className="tabular text-sm font-medium text-fg">{fmtVolCompacto(valor)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-muted">
        <span>{d.ultimo_movimiento ? `Último movimiento ${fmtRelativo(d.ultimo_movimiento)}` : 'Sin movimientos'}</span>
        {d.incidentes_abiertos > 0 && (
          <Badge tone="orange" icon={TriangleExclamationPoint}>
            {d.incidentes_abiertos} incidente{d.incidentes_abiertos > 1 ? 's' : ''}
          </Badge>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
        <Button variant="secondary" size="sm" icon={ClockArrowDown} onClick={onDetalle} className="flex-1">
          Movimientos
        </Button>
        {editable && (
          <>
            <Button variant="ghost" size="icon-sm" onClick={onEditar} aria-label="Editar" title="Editar">
              <Pencil className="size-4" />
            </Button>
            <Button variant="danger-ghost" size="icon-sm" onClick={onEliminar} aria-label="Eliminar" title="Eliminar">
              <Trash className="size-4" />
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

const TIPOS_MOV = {
  ingreso: { label: 'Ingreso', icon: ArrowDownToLine, clase: 'text-sky-600 bg-sky-50 dark:bg-sky-500/10 dark:text-sky-300' },
  traslado_entrada: { label: 'Traslado entrante', icon: ArrowLeftRight, clase: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300' },
  traslado_salida: { label: 'Traslado saliente', icon: ArrowLeftRight, clase: 'text-amber-700 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300' },
  distribucion: { label: 'Distribución', icon: Waypoints, clase: 'text-orange-600 bg-orange-50 dark:bg-orange-500/10 dark:text-orange-300' },
}

function DetalleDeposito({ deposito, onClose }) {
  const consulta = useQuery({
    queryKey: ['depositos', 'movimientos', deposito?.id_deposito],
    queryFn: () => movimientosDeDeposito(deposito.id_deposito, 15),
    enabled: !!deposito,
  })

  return (
    <Modal open={!!deposito} onClose={onClose} title={deposito?.nombre} description="Últimos movimientos del depósito" icon={ClockArrowDown} size="lg">
      {consulta.isPending ? (
        <Spinner className="py-10" />
      ) : consulta.error ? (
        <ErrorState error={consulta.error} />
      ) : !consulta.data?.length ? (
        <EmptyState title="Sin movimientos registrados" />
      ) : (
        <ol className="relative space-y-1 before:absolute before:top-2 before:bottom-2 before:left-[19px] before:w-px before:bg-border">
          {consulta.data.map((m) => {
            const t = TIPOS_MOV[m.tipo]
            const Icono = t.icon
            return (
              <li key={`${m.tipo}-${m.id_movimiento}`} className="relative flex items-center gap-3 rounded-xl py-2 pr-2">
                <span className={cn('relative z-10 grid size-10 shrink-0 place-items-center rounded-full ring-4 ring-surface', t.clase)}>
                  <Icono className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-fg">
                    {t.label} <span className="font-normal text-muted">· {m.detalle}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {fmtFechaHora(m.fecha)} · {nombreCompleto(persona(m, 'usuario'))}
                  </p>
                </div>
                <span className={cn('tabular text-sm font-semibold', Number(m.cantidad) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg')}>
                  {Number(m.cantidad) >= 0 ? '+' : '−'}
                  {fmtVol(Math.abs(m.cantidad))}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Modal>
  )
}
