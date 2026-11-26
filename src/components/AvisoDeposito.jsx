import { TriangleExclamationPoint } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import { fmtPct, fmtVol } from '@/lib/format'
import { nivelDeposito } from '@/lib/visual'
import { Meter } from './ui/StatCard'

/**
 * Muestra el nivel del depósito elegido en un formulario y advierte si la
 * operación excede el stock (salida) o el espacio libre (entrada).
 * La validación definitiva la hace el trigger en la base de datos.
 *
 * modo: 'entrada' (ingreso / destino de traslado) | 'salida' (distribución / origen)
 * revertir: cantidad que se devuelve al editar un movimiento del mismo depósito
 */
export function AvisoDeposito({ depositos, campoDeposito, campoCantidad, modo, original }) {
  const idDeposito = useWatch({ name: campoDeposito })
  const cantidad = Number(useWatch({ name: campoCantidad })) || 0
  const dep = depositos.find((d) => String(d.id_deposito) === String(idDeposito))
  if (!dep) return null

  const actual = Number(dep.cantidad_actual)
  const capacidad = Number(dep.capacidad_maxima)
  // Al editar, el movimiento anterior se revierte antes de aplicar el nuevo
  const revertir = original && String(original.idDeposito) === String(idDeposito) ? Number(original.cantidad) : 0
  const limite = modo === 'entrada' ? capacidad - actual + revertir : actual + revertir
  const excede = cantidad > limite
  const pct = (actual / capacidad) * 100
  const nivel = nivelDeposito(pct)

  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3 sm:col-span-2">
      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-fg">{dep.nombre}</span>
        <span className="tabular text-muted">
          {fmtVol(actual)} de {fmtVol(capacidad)} · {fmtPct(pct)}
        </span>
      </div>
      <Meter value={pct} color={nivel.color} label={`Nivel de ${dep.nombre}`} />
      <p className="mt-2 text-xs text-muted">
        {modo === 'entrada' ? 'Espacio libre' : 'Disponible para salir'}:{' '}
        <b className="tabular font-semibold text-fg">{fmtVol(limite)}</b>
      </p>
      {excede && (
        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
          <TriangleExclamationPoint className="mt-px size-3.5 shrink-0" />
          {modo === 'entrada'
            ? 'La cantidad supera el espacio libre: la base de datos rechazará la operación.'
            : 'La cantidad supera el stock disponible: la base de datos rechazará la operación.'}
        </p>
      )}
    </div>
  )
}
