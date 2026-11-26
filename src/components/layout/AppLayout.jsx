import { Menu, Moon, Sun, X } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Outlet } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'
import { Spinner } from '../ui/Misc'
import { Brand } from './Brand'
import { MobileMenu } from './MobileMenu'
import { TopNav } from './TopNav'
import { UserMenu } from './UserMenu'

// Borde inferior de la cabecera: dos olas que se desplazan (periodo 300, ancho 1200)
const OLA = 'M0 6 C75 16 75 16 150 6 C225 -4 225 -4 300 6 C375 16 375 16 450 6 C525 -4 525 -4 600 6 C675 16 675 16 750 6 C825 -4 825 -4 900 6 C975 16 975 16 1050 6 C1125 -4 1125 -4 1200 6 V0 H0 Z'

function BordeOla() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-full h-4 overflow-hidden" aria-hidden>
      <svg className="absolute top-0 left-0 h-4 w-[200%] animate-wave-slow opacity-40" viewBox="0 0 1200 16" preserveAspectRatio="none">
        <path d={OLA} fill="#0a4a8a" />
      </svg>
      <svg className="absolute top-0 left-0 h-3 w-[200%] animate-wave" viewBox="0 0 1200 16" preserveAspectRatio="none">
        <path d={OLA} fill="#072b55" />
      </svg>
    </div>
  )
}

function EstadoEnVivo({ estado }) {
  const conectado = estado === 'SUBSCRIBED'
  return (
    <span
      className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/15 sm:inline-flex"
      title={conectado ? 'Los datos se actualizan automáticamente (Supabase Realtime)' : `Realtime: ${estado}`}
    >
      <span className="relative flex size-2">
        {conectado && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300 opacity-75" />}
        <span className={cn('relative inline-flex size-2 rounded-full', conectado ? 'bg-emerald-400' : 'bg-slate-400')} />
      </span>
      {conectado ? 'En vivo' : 'Conectando…'}
    </span>
  )
}

export function AppLayout() {
  const { usuario } = useAuth()
  const { oscuro, alternar } = useTheme()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const estadoRealtime = useRealtimeSync(usuario)

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 text-white">
        <div className="relative bg-[#072b55] shadow-lg shadow-blue-950/25">
          {/* Brillos decorativos */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            <div className="absolute -top-24 left-1/4 size-72 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="absolute -top-20 right-10 size-60 rounded-full bg-cyan-300/10 blur-3xl" />
          </div>

          <div className="relative mx-auto flex h-[4.5rem] max-w-[1400px] items-center gap-6 px-4 sm:px-6 lg:px-8">
            <Brand />
            <TopNav className="hidden lg:flex" />

            <div className="ml-auto flex items-center gap-2">
              <EstadoEnVivo estado={estadoRealtime} />
              <button
                type="button"
                onClick={alternar}
                className="grid size-9 cursor-pointer place-items-center rounded-full text-sky-100 transition hover:bg-white/10 hover:text-white"
                aria-label={oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                title={oscuro ? 'Tema claro' : 'Tema oscuro'}
              >
                {oscuro ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              </button>
              <div className="hidden lg:block">
                <UserMenu />
              </div>
              <button
                type="button"
                className="grid size-10 cursor-pointer place-items-center rounded-full bg-white/10 text-white lg:hidden"
                onClick={() => setMenuAbierto((v) => !v)}
                aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={menuAbierto}
              >
                {menuAbierto ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>
          <BordeOla />
        </div>
      </header>

      {menuAbierto && <MobileMenu onClose={() => setMenuAbierto(false)} />}

      <main className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-10 sm:px-6 lg:px-8">
        <Suspense fallback={<Spinner className="py-24" label="Cargando…" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
