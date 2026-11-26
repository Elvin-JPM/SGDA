import { useId } from 'react'
import { cn } from '@/lib/utils'

// Ola periódica (periodo 16, ancho 64) a la altura y: desplazarla -50% produce un bucle continuo
const ola = (y) => `M0 ${y} Q4 ${y - 3} 8 ${y} T16 ${y} T24 ${y} T32 ${y} T40 ${y} T48 ${y} T56 ${y} T64 ${y} V32 H0 Z`
const GOTA = 'M16 2.5C11.2 9.4 6.5 14.6 6.5 20.2a9.5 9.5 0 0 0 19 0C25.5 14.6 20.8 9.4 16 2.5Z'

const TAMANOS = {
  md: { caja: 'size-11 rounded-2xl', svg: 'size-7' },
  lg: { caja: 'size-14 rounded-[1.25rem]', svg: 'size-9' },
}

/** Logo: una gota que se llena de agua en movimiento (mismo lenguaje que los tanques). */
export function LogoMark({ size = 'md', className }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const t = TAMANOS[size]
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center bg-linear-to-br from-cyan-300 via-sky-500 to-blue-700 shadow-lg shadow-sky-900/40 ring-1 ring-white/25',
        t.caja,
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" className={t.svg}>
        <defs>
          <clipPath id={`gota-${id}`}>
            <path d={GOTA} />
          </clipPath>
        </defs>
        <path d={GOTA} fill="rgb(255 255 255 / 0.18)" />
        <g clipPath={`url(#gota-${id})`}>
          <path d={ola(17)} fill="rgb(255 255 255 / 0.55)" className="animate-wave-slow" style={{ transformBox: 'fill-box' }} />
          <path d={ola(19)} fill="#fff" className="animate-wave" style={{ transformBox: 'fill-box' }} />
        </g>
        <path d={GOTA} fill="none" stroke="#fff" strokeWidth="1.6" />
      </svg>
    </span>
  )
}

/**
 * Logo + nombre del sistema.
 * tone="light": sobre fondos oscuros (cabecera, panel del login)
 * tone="dark":  sobre fondos claros
 */
export function Brand({ tone = 'light', size = 'md', subtitulo = 'Distribución de agua', className }) {
  const claro = tone === 'light'
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <LogoMark size={size} />
      <div className="leading-none">
        <p className={cn('font-black tracking-tight', size === 'lg' ? 'text-3xl' : 'text-2xl', claro ? 'text-white' : 'text-fg')}>
          SGDA
          <span className={claro ? 'text-cyan-300' : 'text-sky-500'}>.</span>
        </p>
        <p
          className={cn(
            'mt-1 text-[10px] font-semibold tracking-[0.2em] uppercase',
            claro ? 'text-sky-200/80' : 'text-muted',
          )}
        >
          {subtitulo}
        </p>
      </div>
    </div>
  )
}
