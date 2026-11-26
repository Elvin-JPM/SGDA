import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn } from '@/lib/utils'
import { menuVisible } from './nav'

const PILL = 'inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition'
const INACTIVO = 'text-sky-100/80 hover:bg-white/10 hover:text-white'
const ACTIVO = 'bg-white text-[#072b55] shadow-md shadow-black/20'

/** Navegación principal en la cabecera (escritorio): enlaces y grupos desplegables. */
export function TopNav({ className }) {
  const { puedeVer } = useAuth()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(null)
  const ref = useClickOutside(!!abierto, () => setAbierto(null))

  return (
    <nav ref={ref} className={cn('items-center gap-1', className)} aria-label="Principal">
      {menuVisible(puedeVer).map((entrada) => {
        const Icon = entrada.icon
        if (!entrada.items) {
          return (
            <NavLink key={entrada.to} to={entrada.to} end={entrada.end} className={({ isActive }) => cn(PILL, isActive ? ACTIVO : INACTIVO)}>
              <Icon className="size-4" />
              {entrada.label}
            </NavLink>
          )
        }

        const activo = entrada.items.some((i) => i.to === pathname)
        const desplegado = abierto === entrada.label
        return (
          <div key={entrada.label} className="relative">
            <button
              type="button"
              aria-expanded={desplegado}
              onClick={() => setAbierto(desplegado ? null : entrada.label)}
              className={cn(PILL, 'cursor-pointer', activo ? ACTIVO : desplegado ? 'bg-white/10 text-white' : INACTIVO)}
            >
              <Icon className="size-4" />
              {entrada.label}
              <ChevronDown className={cn('size-3.5 transition-transform', desplegado && 'rotate-180')} />
            </button>

            {desplegado && (
              <div className="absolute top-full left-0 z-50 mt-3 w-80 animate-pop-in rounded-2xl border border-border bg-surface p-2 text-fg shadow-2xl shadow-slate-900/20">
                {entrada.items.map(({ to, label, descripcion, icon: ItemIcon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setAbierto(null)}
                    className={({ isActive }) =>
                      cn('flex items-center gap-3 rounded-xl p-2.5 transition', isActive ? 'bg-primary-soft' : 'hover:bg-surface-2')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn(
                            'grid size-10 shrink-0 place-items-center rounded-xl',
                            isActive ? 'bg-primary text-white' : 'bg-surface-2 text-primary',
                          )}
                        >
                          <ItemIcon className="size-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <span className={cn('block text-sm font-semibold', isActive ? 'text-primary' : 'text-fg')}>{label}</span>
                          <span className="block truncate text-xs text-muted">{descripcion}</span>
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
