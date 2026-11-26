import { CalendarDays, FunnelX, Search } from 'lucide-react'
import { rangoPreset } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Input, Select } from './ui/Input'
import { Button } from './ui/Button'

/** Contenedor de filtros: una fila sobre la tabla */
export function FilterBar({ children, onClear, hayFiltros, className }) {
  return (
    <div className={cn('flex flex-wrap items-end gap-3 border-b border-border p-4', className)}>
      {children}
      {onClear && hayFiltros && (
        <Button variant="ghost" size="sm" icon={FunnelX} onClick={onClear} className="mb-1">
          Limpiar
        </Button>
      )}
    </div>
  )
}

export function FilterSelect({ label, value, onChange, options, placeholder = 'Todos', className }) {
  return (
    <label className={cn('flex min-w-40 flex-col gap-1', className)}>
      <span className="text-xs font-medium text-muted">{label}</span>
      <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)} options={options} placeholder={placeholder} />
    </label>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Buscar…', className }) {
  return (
    <label className={cn('relative flex min-w-56 flex-1 flex-col gap-1', className)}>
      <span className="text-xs font-medium text-muted">Búsqueda</span>
      <span className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
      </span>
    </label>
  )
}

/** Selector de rango de fechas (desde / hasta + rangos rápidos) */
export function DateRangeFilter({ desde, hasta, onChange }) {
  const presets = [
    { clave: '7d', label: '7 días' },
    { clave: '30d', label: '30 días' },
    { clave: 'mes', label: 'Este mes' },
  ]
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-1 text-xs font-medium text-muted">
        <CalendarDays className="size-3.5" /> Periodo
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => onChange({ desde: e.target.value, hasta })} className="w-38" aria-label="Desde" />
        <span className="text-muted">–</span>
        <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => onChange({ desde, hasta: e.target.value })} className="w-38" aria-label="Hasta" />
        <div className="flex gap-1">
          {presets.map((p) => (
            <button
              key={p.clave}
              type="button"
              onClick={() => onChange(rangoPreset(p.clave))}
              className="h-10 cursor-pointer rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-fg-2 transition hover:bg-surface-2 hover:text-fg"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
