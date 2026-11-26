import { useLocation } from 'react-router'
import { grupoDeRuta } from '@/components/layout/nav'
import { cn } from '@/lib/utils'

// Ola periódica (periodo 16, ancho 64) a la altura y: desplazarla -50% produce un bucle continuo
const ola = (y) => `M0 ${y} Q4 ${y - 3} 8 ${y} T16 ${y} T24 ${y} T32 ${y} T40 ${y} T48 ${y} T56 ${y} T64 ${y} V32 H0 Z`

/** Encabezado de página: icono con agua en movimiento, grupo del menú, título y acciones. */
export function PageHeader({ title, description, icon: Icon, actions, className, children }) {
  const { pathname } = useLocation()
  const grupo = grupoDeRuta(pathname)

  return (
    <div className={cn('mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-[1.25rem] bg-linear-to-br from-cyan-400 via-sky-600 to-blue-800 text-white shadow-lg shadow-blue-700/25">
            <svg className="absolute inset-x-0 bottom-0 h-full w-full" viewBox="0 0 32 32" preserveAspectRatio="none" aria-hidden>
              <path d={ola(22)} fill="rgb(255 255 255 / 0.2)" className="animate-wave-slow" style={{ transformBox: 'fill-box' }} />
            </svg>
            <Icon className="relative size-6" />
          </div>
        )}
        <div className="min-w-0">
          {grupo && <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">{grupo}</p>}
          <h1 className="text-3xl font-bold tracking-tight text-fg">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          {children}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
