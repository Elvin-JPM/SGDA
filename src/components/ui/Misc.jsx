import { Inbox, LoaderCircle, TriangleExclamationPoint } from 'lucide-react'
import { cn, iniciales } from '@/lib/utils'
import { Button } from './Button'

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-lg bg-surface-3', className)} />
}

export function Spinner({ className, label }) {
  return (
    <div className={cn('flex items-center justify-center gap-2 text-sm text-muted', className)}>
      <LoaderCircle className="size-5 animate-spin text-primary" />
      {label}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-surface-2 text-muted">
        <Icon className="size-6" />
      </div>
      <p className="font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
        <TriangleExclamationPoint className="size-6" />
      </div>
      <p className="font-medium text-fg">No se pudieron cargar los datos</p>
      <p className="mt-1 max-w-md text-sm text-muted">{error?.message ?? String(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}

/** Mensaje de error dentro de formularios/modales */
export function Alert({ tone = 'error', title, children, className }) {
  const tonos = {
    error: 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200',
    warning: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
    info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200',
  }
  return (
    <div className={cn('rounded-xl border px-4 py-3 text-sm', tonos[tone], className)} role="alert">
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
    </div>
  )
}

const COLORES_AVATAR = [
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-200',
]

export function Avatar({ nombre = '', apellido = '', size = 'md', className }) {
  const hash = [...(nombre + apellido)].reduce((a, c) => a + c.charCodeAt(0), 0)
  const tamanos = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-11 text-sm' }
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold',
        COLORES_AVATAR[hash % COLORES_AVATAR.length],
        tamanos[size],
        className,
      )}
      aria-hidden
    >
      {iniciales(nombre, apellido)}
    </span>
  )
}

/** Control segmentado (pestañas compactas). options: [{ value, label, icon }] */
export function Segmented({ value, onChange, options, className, size = 'md' }) {
  return (
    <div className={cn('inline-flex rounded-xl border border-border bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => {
        const activo = o.value === value
        const Icon = o.icon
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              activo ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {Icon && <Icon className="size-4" />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Interruptor accesible (checkbox con estilo) */
export function Switch({ checked, onChange, disabled, label, className, ...props }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2.5 select-none', disabled && 'cursor-not-allowed opacity-60', className)}>
      <span className="relative inline-flex">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          onChange={(e) => onChange?.(e.target.checked)}
          disabled={disabled}
          {...props}
        />
        <span className="h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-primary peer-focus-visible:ring-4 peer-focus-visible:ring-primary/25 dark:bg-slate-600" />
        <span className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
      {label && <span className="text-sm text-fg">{label}</span>}
    </label>
  )
}

/** Celda con avatar + nombre de una persona */
export function PersonaCell({ persona, detalle }) {
  if (!persona) return <span className="text-muted">—</span>
  return (
    <span className="flex items-center gap-2.5">
      <Avatar nombre={persona.nombre} apellido={persona.apellido} size="sm" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm text-fg">
          {persona.nombre?.split(' ')[0]} {persona.apellido?.split(' ')[0]}
        </span>
        {detalle && <span className="block truncate text-xs text-muted">{detalle}</span>}
      </span>
    </span>
  )
}
