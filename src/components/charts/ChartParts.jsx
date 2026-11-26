import { ChartColumn, Table2 } from 'lucide-react'
import { useState } from 'react'
import { fmtVol } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Card, CardHeader } from '../ui/Card'
import { Segmented, Skeleton } from '../ui/Misc'

/**
 * Tarjeta de gráfico con alternativa en tabla (accesibilidad: los valores se
 * pueden leer sin depender del color ni del tooltip).
 * table: { columns: [{ header, value: (fila) => x, align }], rows }
 */
export function ChartCard({ title, description, icon, legend, table, loading, height = 260, className, children }) {
  const [vista, setVista] = useState('grafico')

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title={title}
        description={description}
        icon={icon}
        actions={
          table && (
            <Segmented
              size="sm"
              value={vista}
              onChange={setVista}
              options={[
                { value: 'grafico', label: 'Gráfico', icon: ChartColumn },
                { value: 'tabla', label: 'Tabla', icon: Table2 },
              ]}
            />
          )
        }
      />
      {legend && vista === 'grafico' && <div className="px-5 pt-3">{legend}</div>}
      <div className="flex-1 p-5 pt-3">
        {loading ? (
          <Skeleton className="w-full" style={{ height }} />
        ) : vista === 'tabla' && table ? (
          <MiniTable {...table} maxHeight={height} />
        ) : (
          <div style={{ height }}>{children}</div>
        )}
      </div>
    </Card>
  )
}

function MiniTable({ columns, rows, maxHeight }) {
  return (
    <div className="scroll-thin overflow-auto rounded-xl border border-border" style={{ maxHeight }}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface-2">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={cn('px-3 py-2 text-xs font-semibold text-muted', c.align === 'right' ? 'text-right' : 'text-left')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {columns.map((c) => (
                <td key={c.header} className={cn('tabular px-3 py-1.5 text-fg', c.align === 'right' ? 'text-right' : 'text-left')}>
                  {c.value(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Leyenda: muestra de color + nombre en color de texto (nunca el texto coloreado) */
export function Legend({ items, className }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-2', className)}>
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span className={cn('rounded-full', it.line ? 'h-0.5 w-4' : 'size-2.5 rounded-sm')} style={{ background: it.color }} />
          {it.label}
        </li>
      ))}
    </ul>
  )
}

/** Tooltip para Recharts con los tokens de la app */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = fmtVol }) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-44 rounded-xl border border-border bg-surface/95 px-3 py-2 text-sm shadow-lg backdrop-blur">
      {label !== undefined && <p className="mb-1.5 font-medium text-fg">{labelFormatter ? labelFormatter(label) : label}</p>}
      <div className="space-y-1">
        {payload.map((p) => (
          <div key={p.dataKey ?? p.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-fg-2">
              <span className="size-2.5 rounded-sm" style={{ background: p.color ?? p.payload?.fill }} />
              {p.name}
            </span>
            <span className="tabular font-medium text-fg">{valueFormatter(p.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
