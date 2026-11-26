import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ChartColumn, Container, Eye, EyeOff, Lock, Mail, Radio, Stethoscope, Users, Waypoints } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { Brand } from '@/components/layout/Brand'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { Alert, Avatar } from '@/components/ui/Misc'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { usuariosDemo } from '@/services/auth'

const schema = z.object({
  correo: z.string().trim().min(1, 'Ingresa tu correo').email('Correo no válido'),
  contrasena: z.string().min(1, 'Ingresa tu contraseña'),
})

const CARACTERISTICAS = [
  { icon: Container, texto: 'Nivel de cada depósito en tiempo real' },
  { icon: Waypoints, texto: 'Ingresos, traslados y distribución por sector' },
  { icon: ChartColumn, texto: 'Indicadores y reportes calculados en la base de datos' },
  { icon: Radio, texto: 'Actualizaciones en vivo con Supabase Realtime' },
]

function Olas() {
  const onda = 'M0 40 C150 10 150 10 300 40 C450 70 450 70 600 40 C750 10 750 10 900 40 C1050 70 1050 70 1200 40 V120 H0 Z'
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 overflow-hidden" aria-hidden>
      <svg className="absolute bottom-0 h-28 w-[200%] animate-wave-slow opacity-30" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <path d={onda} fill="#7dd3fc" />
      </svg>
      <svg className="absolute bottom-0 h-20 w-[200%] animate-wave opacity-40" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <path d={onda} fill="#38bdf8" />
      </svg>
    </div>
  )
}

export function LoginPage() {
  const { usuario, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState(null)
  const [verClave, setVerClave] = useState(false)

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { correo: '', contrasena: '' } })
  const { register, handleSubmit, setValue, setFocus, formState } = form

  const demo = useQuery({ queryKey: ['login', 'usuarios-demo'], queryFn: usuariosDemo, retry: false })

  if (usuario) return <Navigate to="/" replace />

  const entrar = handleSubmit(async ({ correo, contrasena }) => {
    setError(null)
    try {
      await login(correo, contrasena)
      navigate(location.state?.desde ?? '/', { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  const elegirDemo = (correo) => {
    setValue('correo', correo, { shouldValidate: true })
    setFocus('contrasena')
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Panel de presentación */}
      <section className="relative hidden overflow-hidden bg-linear-to-br from-[#0a4a8a] via-[#072b55] to-[#041a33] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-sky-300/20 blur-3xl" />
        <div className="absolute top-1/3 -left-32 size-80 rounded-full bg-indigo-400/20 blur-3xl" />
        <Brand size="lg" subtitulo="Sistema de Gestión de Distribución de Agua" className="relative" />

        <div className="relative my-auto max-w-lg">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
            Cada metro cúbico,
            <br />
            bajo control.
          </h1>
          <p className="mt-4 text-lg text-sky-100/85">
            Fuentes, depósitos, distribución por sectores e incidentes de la red en un solo lugar.
          </p>
          <ul className="mt-10 space-y-4">
            {CARACTERISTICAS.map(({ icon: Icon, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-sky-50">
                <span className="grid size-9 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20">
                  <Icon className="size-4" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <Olas />
      </section>

      {/* Formulario */}
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Brand tone="dark" size="lg" className="mb-10 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight text-fg">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-muted">Ingresa con tu correo institucional.</p>

          <form onSubmit={entrar} noValidate className="mt-8 space-y-4">
            {error && <Alert>{error}</Alert>}
            <Field label="Correo" htmlFor="correo" error={formState.errors.correo?.message}>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input id="correo" type="email" autoComplete="username" placeholder="nombre@sgda.hn" className="h-11 pl-9" {...register('correo')} />
              </div>
            </Field>
            <Field label="Contraseña" htmlFor="contrasena" error={formState.errors.contrasena?.message}>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input
                  id="contrasena"
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-11 pr-10 pl-9"
                  {...register('contrasena')}
                />
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted hover:text-fg"
                  aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {verClave ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
              Entrar <ArrowRight className="size-4" />
            </Button>
          </form>

          {demo.data?.length > 0 && (
            <details className="group mt-8 rounded-2xl border border-border bg-surface">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-fg">
                <Users className="size-4 text-muted" />
                Usuarios de prueba
                <span className="ml-auto text-xs text-muted group-open:hidden">Ver</span>
              </summary>
              <ul className="scroll-thin max-h-64 overflow-y-auto border-t border-border p-2">
                {demo.data.map((u) => (
                  <li key={u.id_usuario}>
                    <button
                      type="button"
                      onClick={() => elegirDemo(u.correo)}
                      className={cn('flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-surface-2')}
                    >
                      <Avatar nombre={u.nombre} apellido={u.apellido} size="sm" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-sm text-fg">
                          {u.nombre.split(' ')[0]} {u.apellido.split(' ')[0]}
                        </span>
                        <span className="block truncate text-xs text-muted">{u.rol}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <Link
            to="/diagnostico"
            className="mt-6 inline-flex items-center gap-2 text-sm text-muted transition hover:text-primary"
          >
            <Stethoscope className="size-4" />
            Diagnóstico de conexión con Supabase
          </Link>
        </div>
      </section>
    </div>
  )
}
