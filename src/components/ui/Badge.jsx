import { cn } from '@/lib/utils'

const TONOS = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-500/15 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-400/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/25',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/25',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/25',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-400/25',
  red: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/25',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/25',
  cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-400/25',
}

export function Badge({ tone = 'gray', icon: Icon, className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        TONOS[tone],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="size-3.5" />}
      {children}
    </span>
  )
}

/** Punto + texto para estados activo/inactivo */
export function EstadoActivo({ activo, si = 'Activo', no = 'Inactivo' }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm', activo ? 'text-fg' : 'text-muted')}>
      <span className={cn('size-2 rounded-full', activo ? 'bg-emerald-500' : 'bg-slate-400')} />
      {activo ? si : no}
    </span>
  )
}
