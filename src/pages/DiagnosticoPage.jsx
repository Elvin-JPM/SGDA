import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Braces, CircleCheck, CircleX, Database, KeyRound, Radio, RefreshCw, ServerCog, TriangleExclamationPoint } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { Brand } from '@/components/layout/Brand'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Alert, Spinner } from '@/components/ui/Misc'
import { TABLAS } from '@/lib/constants'
import { esFaltaSetup } from '@/lib/errors'
import { supabaseUrl } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { diagnosticoObjetos, diagnosticoTablas, listarEndpoints, probarRealtime } from '@/services/diagnostico'

const claveVisible = (() => {
  const k = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  return k ? `${k.slice(0, 18)}…${k.slice(-4)}` : '—'
})()

const ESPERADOS = new Map(TABLAS.map((t) => [t.tabla, t.esperado]))

function Estado({ ok, warn, texto }) {
  const Icono = ok ? CircleCheck : warn ? TriangleExclamationPoint : CircleX
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-sm font-medium',
        ok ? 'text-emerald-700 dark:text-emerald-400' : warn ? 'text-amber-700 dark:text-amber-300' : 'text-red-600 dark:text-red-400',
      )}
    >
      <Icono className="size-4" /> {texto}
    </span>
  )
}

/**
 * Diagnóstico de la conexión: variables de entorno, estado de las tablas
 * (registros, secuencias, RLS y acceso directo), objetos de los scripts SQL y
 * Realtime. Todo se consulta con endpoints. Disponible sin iniciar sesión.
 */
export default function DiagnosticoPage() {
  const { usuario } = useAuth()
  const tablas = useQuery({ queryKey: ['diagnostico', 'tablas'], queryFn: diagnosticoTablas, retry: false })
  const objetos = useQuery({ queryKey: ['diagnostico', 'objetos'], queryFn: diagnosticoObjetos, retry: false })
  const endpoints = useQuery({ queryKey: ['endpoints'], queryFn: listarEndpoints, retry: false })
  const realtime = useQuery({ queryKey: ['diagnostico', 'realtime'], queryFn: () => probarRealtime(), retry: false })

  const refrescar = () => {
    tablas.refetch()
    objetos.refetch()
    endpoints.refetch()
    realtime.refetch()
  }

  const error = tablas.error ?? objetos.error
  const faltanScripts = error && esFaltaSetup(error)
  const conAccesoDirecto = (tablas.data ?? []).filter((t) => t.acceso_directo)
  const faltanObjetos = (objetos.data ?? []).filter((o) => !o.ok)
  const todoBien = tablas.data && objetos.data && !conAccesoDirecto.length && !faltanObjetos.length

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Brand tone="dark" />
        <div className="flex gap-2">
          <Button variant="secondary" icon={RefreshCw} onClick={refrescar}>
            Volver a probar
          </Button>
          <Link to={usuario ? '/' : '/login'}>
            <Button variant="ghost" icon={ArrowLeft}>
              {usuario ? 'Volver al sistema' : 'Ir al login'}
            </Button>
          </Link>
        </div>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-fg">Diagnóstico de conexión con Supabase</h1>
      <p className="mt-1 text-sm text-muted">
        Comprueba que los endpoints SQL estén publicados y que la base de datos esté lista para la app.
      </p>

      <div className="mt-6 space-y-4">
        {faltanScripts && (
          <Alert tone="warning" title="Los endpoints todavía no existen en la base de datos">
            En Supabase → SQL Editor ejecuta <code>supabase/setup_app.sql</code> y después <code>supabase/endpoints.sql</code>.
          </Alert>
        )}
        {error && !faltanScripts && <Alert title="No se pudo consultar la base de datos">{error.message}</Alert>}
        {conAccesoDirecto.length > 0 && (
          <Alert tone="warning" title="La clave publishable todavía puede leer tablas directamente">
            Tablas con acceso directo: {conAccesoDirecto.map((t) => t.tabla).join(', ')}. Ejecuta de nuevo <code>supabase/endpoints.sql</code>{' '}
            (sección 14, permisos) para que todo pase por los endpoints.
          </Alert>
        )}
        {faltanObjetos.length > 0 && (
          <Alert tone="warning" title="Faltan objetos de la base de datos">
            No se encontraron: {faltanObjetos.map((o) => o.nombre).join(', ')}. Ejecuta <code>supabase/setup_app.sql</code> y{' '}
            <code>supabase/endpoints.sql</code>.
          </Alert>
        )}
        {todoBien && (
          <Alert tone="success" title="Todo listo">
            Los {endpoints.data?.length ?? ''} endpoints están publicados y las tablas solo se pueden usar a través de ellos.
          </Alert>
        )}

        <Card>
          <CardHeader title="1. Variables de entorno" description="Archivo .env.local" icon={KeyRound} />
          <dl className="grid gap-3 p-5 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-surface-2 px-4 py-3">
              <dt className="text-xs text-muted">VITE_SUPABASE_URL</dt>
              <dd className="mt-0.5 font-mono text-xs break-all text-fg">{supabaseUrl || '—'}</dd>
            </div>
            <div className="rounded-xl bg-surface-2 px-4 py-3">
              <dt className="text-xs text-muted">VITE_SUPABASE_PUBLISHABLE_KEY</dt>
              <dd className="mt-0.5 font-mono text-xs break-all text-fg">{claveVisible}</dd>
            </div>
            <div className="rounded-xl bg-surface-2 px-4 py-3 sm:col-span-2">
              <dt className="text-xs text-muted">Endpoints</dt>
              <dd className="mt-0.5 font-mono text-xs break-all text-fg">POST {supabaseUrl || '…'}/rest/v1/rpc/&lt;endpoint&gt;</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="2. Tablas"
            description="Endpoint api_diagnostico_tablas: registros reales, secuencias, RLS y si la API puede tocar la tabla sin pasar por un endpoint."
            icon={Database}
          />
          <div className="p-5">
            {tablas.isPending ? (
              <Spinner className="py-8" />
            ) : tablas.error ? (
              <p className="text-sm text-muted">No disponible.</p>
            ) : (
              <div className="scroll-thin overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-surface-2 text-xs text-muted">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Tabla</th>
                      <th className="px-4 py-2 text-right font-semibold">Insertadas inicialmente</th>
                      <th className="px-4 py-2 text-right font-semibold">Registros actuales</th>
                      <th className="px-4 py-2 text-left font-semibold">Secuencia</th>
                      <th className="px-4 py-2 text-left font-semibold">RLS</th>
                      <th className="px-4 py-2 text-left font-semibold">Acceso directo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tablas.data.map((t) => (
                      <tr key={t.tabla} className="border-t border-border">
                        <td className="px-4 py-2 font-mono text-xs text-fg">{t.tabla}</td>
                        <td className="tabular px-4 py-2 text-right text-muted">{ESPERADOS.get(t.tabla) ?? '—'}</td>
                        <td className="tabular px-4 py-2 text-right font-semibold text-fg">{t.registros}</td>
                        <td className="px-4 py-2">
                          <Badge tone={t.secuencia_ok ? 'green' : 'red'}>{t.secuencia_ok ? `próximo id ${t.siguiente_id}` : 'desincronizada'}</Badge>
                        </td>
                        <td className="px-4 py-2">
                          <Estado ok={t.rls_activo} warn={!t.rls_activo} texto={t.rls_activo ? 'Activo' : 'Inactivo'} />
                        </td>
                        <td className="px-4 py-2">
                          <Estado ok={!t.acceso_directo} warn={t.acceso_directo} texto={t.acceso_directo ? 'Permitido' : 'Solo endpoints'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="3. Objetos de la base de datos"
            description="Endpoint api_diagnostico_objetos: vistas, triggers y funciones internas"
            icon={ServerCog}
            actions={
              endpoints.data && (
                <Link to="/endpoints" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                  <Braces className="size-4" /> {endpoints.data.length} endpoints
                </Link>
              )
            }
          />
          <div className="p-5">
            {objetos.isPending ? (
              <Spinner className="py-6" />
            ) : objetos.error ? (
              <p className="text-sm text-muted">No disponible.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {objetos.data.map((o) => (
                  <li key={o.nombre} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-2.5">
                    <span>
                      <span className="block font-mono text-xs text-fg">{o.nombre === 'send' ? 'realtime.send' : o.nombre}</span>
                      <span className="text-xs text-muted">{o.tipo}</span>
                    </span>
                    <Estado ok={o.ok} texto={o.ok ? 'Disponible' : 'No encontrado'} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="4. Realtime" description="Canal de avisos en vivo (WebSocket)" icon={Radio} />
          <div className="p-5">
            {realtime.isPending ? (
              <Spinner label="Conectando…" className="justify-start" />
            ) : (
              <Estado
                ok={realtime.data?.ok}
                warn={!realtime.data?.ok}
                texto={realtime.data?.ok ? 'Conectado: la app recibirá avisos de cambios en vivo' : `No se pudo conectar (${realtime.data?.estado})`}
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
