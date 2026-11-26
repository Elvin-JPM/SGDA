import { cn } from '@/lib/utils'
import { fmtPct } from '@/lib/format'
import { nivelDeposito } from '@/lib/visual'

// Onda periódica: el trazo repite su forma cada 600 unidades, así que
// desplazarla -50% de su ancho (1200) produce un bucle sin saltos.
const ONDA = 'M0 10 C150 0 150 0 300 10 C450 20 450 20 600 10 C750 0 750 0 900 10 C1050 20 1050 20 1200 10 V24 H0 Z'

/** Tanque animado con nivel de agua. */
export function TankGauge({ porcentaje, className, compacto = false }) {
  const pct = Math.max(0, Math.min(100, Number(porcentaje) || 0))
  const nivel = nivelDeposito(pct)

  return (
    <div
      className={cn('relative overflow-hidden rounded-[1.25rem] border-2', compacto ? 'h-20 w-14' : 'h-40 w-full', className)}
      style={{
        borderColor: `color-mix(in oklab, ${nivel.color} 35%, var(--border))`,
        background: `color-mix(in oklab, ${nivel.color} 9%, var(--surface))`,
      }}
      role="img"
      aria-label={`Nivel ${fmtPct(pct)} (${nivel.etiqueta})`}
    >
      {/* Marcas de nivel */}
      {!compacto &&
        [25, 50, 75].map((m) => (
          <div key={m} className="absolute inset-x-0 border-t border-dashed border-border/70" style={{ bottom: `${m}%` }} />
        ))}

      <div
        className="absolute inset-x-0 bottom-0 transition-[height] duration-1000 ease-out"
        style={{ height: `${pct}%`, background: `linear-gradient(to top, color-mix(in oklab, ${nivel.color} 100%, black 12%), ${nivel.color})` }}
      >
        {pct > 0 && pct < 100 && (
          <>
            <svg className="absolute -top-[11px] left-0 h-3 w-[200%] animate-wave-slow opacity-50" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden>
              <path d={ONDA} fill={nivel.color} />
            </svg>
            <svg className="absolute -top-[9px] left-0 h-2.5 w-[200%] animate-wave" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden>
              <path d={ONDA} fill={nivel.color} />
            </svg>
          </>
        )}
      </div>

      {!compacto && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="rounded-full bg-surface/85 px-3 py-1 text-lg font-semibold text-fg shadow-sm backdrop-blur">
            {fmtPct(pct)}
          </span>
        </div>
      )}
    </div>
  )
}
