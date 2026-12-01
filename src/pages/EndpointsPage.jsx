import { useQuery } from '@tanstack/react-query'
import { Braces, Code, Database, Play, Send, SquareFunction } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FilterBar, FilterSelect, SearchInput } from '@/components/Filters'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { listarEndpoints } from '@/services/endpoints'

/** "p_desde date DEFAULT NULL::date, p_limite integer DEFAULT 10" → [{ nombre, tipo, opcional }] */
function parametros(texto) {
  if (!texto) return []
  return texto.split(/,\s*(?=p_)/).map((p) => {
    const [, nombre, tipo] = /^(\S+)\s+(.+?)(?:\s+DEFAULT\s+.*)?$/.exec(p.trim()) ?? [null, p, '']
    return { nombre, tipo, opcional: /\sDEFAULT\s/.test(p) }
  })
}

/** "TABLE(id_ingreso integer, fuente character varying, …)" → 'Filas con 13 columnas' */
function resumenRetorno(retorna) {
  const tabla = /^TABLE\((.*)\)$/.exec(retorna)
  if (tabla) return `Filas · ${tabla[1].split(/,\s*/).length} columnas`
  return retorna === 'integer' ? 'id (integer)' : retorna
}

const EJEMPLO = `// src/lib/api.js — la única forma en que la app pide datos
const respuesta = await fetch(\`\${VITE_SUPABASE_URL}/rest/v1/rpc/api_ingreso_agua_listar\`, {
  method: 'POST',
  headers: { apikey: CLAVE_PUBLISHABLE, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_desde: '2026-10-01', p_hasta: '2026-10-31', p_limite: 10 }),
})
const filas = await respuesta.json()   // resultado del SELECT de la función`

/**
 * Catálogo de endpoints de la API: cada uno es una función SQL de
 * supabase/endpoints.sql. La lista y el código se leen de pg_proc mediante
 * el endpoint api_endpoint_listar.
 */
export default function EndpointsPage() {
  // El catálogo no cambia mientras se usa la app: no hace falta refrescarlo
  const consulta = useQuery({ queryKey: ['endpoints'], queryFn: listarEndpoints, refetchInterval: false })
  const [busqueda, setBusqueda] = useState('')
  const [modulo, setModulo] = useState('')
  const [tipo, setTipo] = useState('')

  const todos = useMemo(() => consulta.data ?? [], [consulta.data])
  const modulos = useMemo(() => [...new Set(todos.map((e) => e.modulo))], [todos])
  const texto = busqueda.trim().toLowerCase()
  const visibles = todos.filter(
    (e) =>
      (!modulo || e.modulo === modulo) &&
      (!tipo || e.tipo === tipo) &&
      (!texto || e.nombre.includes(texto) || e.descripcion?.toLowerCase().includes(texto) || e.codigo.toLowerCase().includes(texto)),
  )
  const grupos = modulos.map((m) => ({ modulo: m, items: visibles.filter((e) => e.modulo === m) })).filter((g) => g.items.length)
  const consultas = todos.filter((e) => e.tipo === 'Consulta').length

  return (
    <>
      <PageHeader
        title="Endpoints SQL"
        description="La app no consulta tablas: cada operación es una petición HTTP a una función SQL de PostgreSQL."
        icon={Braces}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Endpoints publicados" value={todos.length} icon={SquareFunction} loading={consulta.isPending} />
        <StatCard label="Consultas (SELECT)" value={consultas} icon={Database} accent="var(--chart-1)" loading={consulta.isPending} />
        <StatCard
          label="Modificaciones (INSERT · UPDATE · DELETE)"
          value={todos.length - consultas}
          icon={Send}
          accent="var(--chart-2)"
          loading={consulta.isPending}
        />
        <StatCard label="Módulos" value={modulos.length} icon={Braces} accent="var(--chart-3)" loading={consulta.isPending} />
      </div>

      <Card className="mb-6 grid gap-5 p-5 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-semibold text-fg">Cómo funciona</h2>
          <ol className="mt-3 space-y-2 text-sm text-fg-2">
            <li>
              <b className="text-fg">1.</b> La pantalla llama a un servicio (<code>src/services</code>), que hace un <code>fetch</code> con método
              POST.
            </li>
            <li>
              <b className="text-fg">2.</b> Supabase (PostgREST) recibe la petición en <code>/rest/v1/rpc/&lt;endpoint&gt;</code> y ejecuta la
              función SQL con esos parámetros.
            </li>
            <li>
              <b className="text-fg">3.</b> La función hace el SELECT, INSERT, UPDATE o DELETE y devuelve el resultado en JSON.
            </li>
            <li>
              <b className="text-fg">4.</b> El rol de la API solo tiene permiso <code>EXECUTE</code> sobre los endpoints: no puede leer ni
              modificar las tablas directamente.
            </li>
          </ol>
        </div>
        <pre className="scroll-thin overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-sky-100">{EJEMPLO}</pre>
      </Card>

      <Card className="mb-4">
        <FilterBar
          className="border-b-0"
          hayFiltros={!!(busqueda || modulo || tipo)}
          onClear={() => {
            setBusqueda('')
            setModulo('')
            setTipo('')
          }}
        >
          <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Nombre, descripción o texto del SQL…" />
          <FilterSelect label="Módulo" value={modulo} onChange={setModulo} options={modulos.map((m) => ({ value: m, label: m }))} />
          <FilterSelect
            label="Tipo"
            value={tipo}
            onChange={setTipo}
            options={[
              { value: 'Consulta', label: 'Consultas' },
              { value: 'Modificación', label: 'Modificaciones' },
            ]}
          />
        </FilterBar>
      </Card>

      {consulta.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : consulta.error ? (
        <Card>
          <ErrorState error={consulta.error} onRetry={consulta.refetch} />
        </Card>
      ) : !grupos.length ? (
        <Card>
          <EmptyState icon={Braces} title="Ningún endpoint coincide con la búsqueda" />
        </Card>
      ) : (
        <div className="space-y-8">
          {grupos.map((g) => (
            <section key={g.modulo}>
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-primary uppercase">
                {g.modulo} <span className="font-medium tracking-normal text-muted normal-case">· {g.items.length}</span>
              </h2>
              <div className="space-y-3">
                {g.items.map((e) => (
                  <EndpointCard key={e.nombre} endpoint={e} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

function EndpointCard({ endpoint: e }) {
  const params = parametros(e.parametros)
  // Se puede probar desde aquí si es una consulta sin parámetros obligatorios
  const ejecutable = e.tipo === 'Consulta' && params.every((p) => p.opcional)
  const [prueba, setPrueba] = useState(null)

  const probar = async () => {
    setPrueba({ cargando: true })
    const inicio = performance.now()
    try {
      const datos = await api(e.nombre)
      setPrueba({ datos, ms: Math.round(performance.now() - inicio) })
    } catch (err) {
      setPrueba({ error: errorMessage(err) })
    }
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <code className="font-mono text-sm font-semibold text-fg">{e.nombre}</code>
            <Badge tone={e.tipo === 'Consulta' ? 'blue' : 'amber'}>{e.tipo}</Badge>
          </div>
          <p className="mt-1 text-sm text-fg-2">{e.descripcion}</p>
          <p className="mt-1 font-mono text-xs text-muted">
            POST /rest/v1/rpc/{e.nombre} → {resumenRetorno(e.retorna)}
          </p>
        </div>
        {ejecutable && (
          <Button variant="secondary" size="sm" icon={Play} onClick={probar} loading={prueba?.cargando}>
            Probar
          </Button>
        )}
      </div>

      {params.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {params.map((p) => (
            <span
              key={p.nombre}
              className={cn(
                'rounded-lg border px-2 py-0.5 font-mono text-[11px]',
                p.opcional ? 'border-dashed border-border text-muted' : 'border-border bg-surface-2 text-fg-2',
              )}
              title={p.opcional ? 'Opcional (tiene valor por defecto)' : 'Obligatorio'}
            >
              {p.nombre} <span className="text-muted">{p.tipo}</span>
            </span>
          ))}
        </div>
      )}

      {prueba && !prueba.cargando && (
        <div className="mt-3 rounded-xl border border-border bg-surface-2 p-3 text-xs">
          {prueba.error ? (
            <p className="text-red-600 dark:text-red-400">{prueba.error}</p>
          ) : (
            <>
              <p className="mb-2 text-muted">
                {Array.isArray(prueba.datos) ? `${prueba.datos.length} filas` : 'Resultado'} en {prueba.ms} ms
                {Array.isArray(prueba.datos) && prueba.datos.length > 3 && ' · se muestran las 3 primeras'}
              </p>
              <pre className="scroll-thin max-h-64 overflow-auto font-mono text-[11px] text-fg-2">
                {JSON.stringify(Array.isArray(prueba.datos) ? prueba.datos.slice(0, 3) : prueba.datos, null, 2)}
              </pre>
            </>
          )}
        </div>
      )}

      <details className="group mt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-primary hover:underline">
          <Code className="size-3.5" /> Ver SQL
        </summary>
        <pre className="scroll-thin mt-2 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-sky-100">
          {`-- Retorna: ${e.retorna}\n${e.codigo.trim()}`}
        </pre>
      </details>
    </Card>
  )
}
