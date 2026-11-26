import { cn } from '@/lib/utils'
import { Skeleton } from './Misc'

/** Indicador: etiqueta · valor · detalle (opcional) */
export function StatCard({ label, value, detail, icon: Icon, accent = 'var(--primary)', loading, children, className }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-sm shadow-slate-900/[0.03]', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl"
            style={{ color: accent, background: `color-mix(in oklab, ${accent} 14%, transparent)` }}
          >
            <Icon className="size-[18px]" />
          </span>
        )}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-32" />
          <Skeleton className="mt-2 h-4 w-24" />
        </>
      ) : (
        <>
          <p className="mt-1 text-[1.7rem] leading-tight font-semibold tracking-tight text-fg">{value}</p>
          {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
          {children}
        </>
      )}
    </div>
  )
}

/** Barra de progreso (medidor). La pista es un tono claro del mismo color. */
export function Meter({ value, color = 'var(--chart-1)', className, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full', className)}
      style={{ background: `color-mix(in oklab, ${color} 16%, var(--surface))` }}
      role="meter"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}
