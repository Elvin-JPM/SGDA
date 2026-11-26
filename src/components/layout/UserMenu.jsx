import { ChevronDown, LogOut, Stethoscope } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn, nombreCompleto } from '@/lib/utils'
import { Avatar } from '../ui/Misc'

/** Menú del usuario en la cabecera: datos de la sesión, diagnóstico y cerrar sesión. */
export function UserMenu() {
  const { usuario, logout } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const ref = useClickOutside(abierto, () => setAbierto(false))

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className={cn(
          'flex cursor-pointer items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-white transition hover:bg-white/10',
          abierto && 'bg-white/10',
        )}
      >
        <Avatar nombre={usuario?.nombre} apellido={usuario?.apellido} className="ring-2 ring-white/40" />
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-sm font-semibold">{usuario?.nombre?.split(' ')[0]}</span>
          <span className="block max-w-36 truncate text-[11px] text-sky-200/80">{usuario?.rol}</span>
        </span>
        <ChevronDown className={cn('size-3.5 text-sky-200 transition-transform', abierto && 'rotate-180')} />
      </button>

      {abierto && (
        <div className="absolute top-full right-0 z-50 mt-3 w-72 animate-pop-in overflow-hidden rounded-2xl border border-border bg-surface text-fg shadow-2xl shadow-slate-900/20">
          <div className="flex items-center gap-3 bg-linear-to-br from-sky-50 to-blue-50 p-4 dark:from-sky-500/10 dark:to-blue-500/5">
            <Avatar nombre={usuario?.nombre} apellido={usuario?.apellido} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{nombreCompleto(usuario)}</p>
              <p className="truncate text-xs text-muted">{usuario?.correo}</p>
              <p className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{usuario?.rol}</p>
            </div>
          </div>
          <div className="p-2">
            <Link
              to="/diagnostico"
              onClick={() => setAbierto(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-fg-2 transition hover:bg-surface-2 hover:text-fg"
            >
              <Stethoscope className="size-4" /> Diagnóstico de conexión
            </Link>
            <button
              type="button"
              onClick={logout}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
