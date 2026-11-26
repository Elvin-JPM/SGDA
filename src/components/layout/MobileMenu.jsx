import { LogOut, Stethoscope } from 'lucide-react'
import { NavLink } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { cn, nombreCompleto } from '@/lib/utils'
import { Avatar } from '../ui/Misc'
import { menuVisible } from './nav'

const ITEM = ({ isActive }) =>
  cn(
    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
    isActive ? 'bg-primary text-white shadow-md shadow-primary/25' : 'text-fg-2 hover:bg-surface-2 hover:text-fg',
  )

/** Menú desplegable para pantallas pequeñas. */
export function MobileMenu({ onClose }) {
  const { usuario, logout, puedeVer } = useAuth()

  return (
    <div className="fixed inset-x-0 top-[4.5rem] bottom-0 z-40 lg:hidden">
      <div className="absolute inset-0 animate-fade-in bg-slate-950/50" onClick={onClose} />
      <div className="scroll-thin relative max-h-full animate-pop-in overflow-y-auto rounded-b-3xl border-b border-border bg-surface p-4 shadow-2xl">
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          <Avatar nombre={usuario?.nombre} apellido={usuario?.apellido} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-fg">{nombreCompleto(usuario)}</p>
            <p className="truncate text-xs text-muted">{usuario?.rol}</p>
          </div>
        </div>

        <nav className="space-y-4" aria-label="Principal">
          {menuVisible(puedeVer).map((e) =>
            e.items ? (
              <div key={e.label}>
                <p className="mb-1 px-3 text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{e.label}</p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {e.items.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} onClick={onClose} className={ITEM}>
                      <Icon className="size-[18px]" /> {label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : (
              <NavLink key={e.to} to={e.to} end={e.end} onClick={onClose} className={ITEM}>
                <e.icon className="size-[18px]" /> {e.label}
              </NavLink>
            ),
          )}
        </nav>

        <div className="mt-4 grid gap-1 border-t border-border pt-4 sm:grid-cols-2">
          <NavLink to="/diagnostico" onClick={onClose} className={ITEM}>
            <Stethoscope className="size-[18px]" /> Diagnóstico de conexión
          </NavLink>
          <button
            type="button"
            onClick={logout}
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
          >
            <LogOut className="size-[18px]" /> Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
