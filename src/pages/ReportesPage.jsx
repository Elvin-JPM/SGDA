import { useQuery } from '@tanstack/react-query'
import { Code, Container, Download, FileChartColumn, MapPin, Mountain } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorState, Segmented } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { Meter } from '@/components/ui/StatCard'
import { descargarCsv } from '@/lib/csv'
import { fmtEntero, fmtFecha, fmtPct, fmtRelativo, fmtVol } from '@/lib/format'
import { cn, sumar } from '@/lib/utils'
import { nivelDeposito } from '@/lib/visual'
import { listarEstadoDepositos, resumenFuentes, resumenSectores } from '@/services/infraestructura'

const num = (v) => <span className="tabular">{fmtVol(v)}</span>

const REPORTES = {
  depositos: {
    titulo: 'Balance de depósitos',
    descripcion: 'Entradas y salidas acumuladas de cada depósito.',
    icon: Container,
    vista: 'v_deposito_estado',
    endpoint: 'api_deposito_estado',
    queryKey: ['reportes', 'depositos'],
    queryFn: listarEstadoDepositos,
    rowKey: (r) => r.id_deposito,
    sql: `SELECT d.id_deposito, d.nombre, d.capacidad_maxima, d.cantidad_actual,
       ROUND(d.cantidad_actual * 100.0 / d.capacidad_maxima, 1) AS porcentaje,
       COALESCE(ing.total, 0) AS total_ingresado,
       COALESCE(ent.total, 0) AS total_traslado_entrada,
       COALESCE(sal.total, 0) AS total_traslado_salida,
       COALESCE(dis.total, 0) AS total_distribuido
FROM deposito d
LEFT JOIN (SELECT id_deposito, SUM(volumen) total FROM ingreso_agua GROUP BY id_deposito) ing USING (id_deposito)
LEFT JOIN (SELECT id_deposito_destino AS id_deposito, SUM(cantidad) total FROM traslado_interno GROUP BY 1) ent USING (id_deposito)
LEFT JOIN (SELECT id_deposito_origen AS id_deposito, SUM(cantidad) total FROM traslado_interno GROUP BY 1) sal USING (id_deposito)
LEFT JOIN (SELECT id_deposito, SUM(volumen) total FROM distribucion GROUP BY id_deposito) dis USING (id_deposito);`,
    columnas: [
      { key: 'nombre', header: 'Depósito', cell: (r) => <span className="font-medium">{r.nombre}</span> },
      {
        key: 'nivel',
        header: 'Nivel',
        cell: (r) => {
          const n = nivelDeposito(r.porcentaje)
          return (
            <div className="w-32">
              <div className="mb-1 flex justify-between text-xs">
                <span className="tabular font-medium text-fg">{fmtPct(r.porcentaje)}</span>
                <span className="text-muted">{n.etiqueta}</span>
              </div>
              <Meter value={r.porcentaje} color={n.color} label={r.nombre} />
            </div>
          )
        },
      },
      { key: 'actual', header: 'Actual', align: 'right', cell: (r) => num(r.cantidad_actual) },
      { key: 'ingresado', header: 'Ingresado', align: 'right', cell: (r) => num(r.total_ingresado) },
      { key: 'entrada', header: 'Traslado entra', align: 'right', cell: (r) => num(r.total_traslado_entrada) },
      { key: 'salida', header: 'Traslado sale', align: 'right', cell: (r) => num(r.total_traslado_salida) },
      { key: 'distribuido', header: 'Distribuido', align: 'right', cell: (r) => num(r.total_distribuido) },
      {
        key: 'neto',
        header: 'Balance neto',
        align: 'right',
        cell: (r) => {
          const neto = balance(r)
          return (
            <span className={cn('tabular font-semibold', neto >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-fg')}>
              {neto >= 0 ? '+' : '−'}
              {fmtVol(Math.abs(neto))}
            </span>
          )
        },
      },
    ],
    csv: [
      { header: 'Depósito', value: (r) => r.nombre },
      { header: 'Capacidad (m³)', value: (r) => r.capacidad_maxima },
      { header: 'Actual (m³)', value: (r) => r.cantidad_actual },
      { header: 'Porcentaje', value: (r) => r.porcentaje },
      { header: 'Ingresado (m³)', value: (r) => r.total_ingresado },
      { header: 'Traslado entrante (m³)', value: (r) => r.total_traslado_entrada },
      { header: 'Traslado saliente (m³)', value: (r) => r.total_traslado_salida },
      { header: 'Distribuido (m³)', value: (r) => r.total_distribuido },
      { header: 'Balance neto (m³)', value: (r) => balance(r).toFixed(2) },
    ],
    totales: (filas) => [
      { label: 'Ingresado', valor: fmtVol(sumar(filas, 'total_ingresado')) },
      { label: 'Distribuido', valor: fmtVol(sumar(filas, 'total_distribuido')) },
      { label: 'Trasladado', valor: fmtVol(sumar(filas, 'total_traslado_salida')) },
      { label: 'Almacenado hoy', valor: fmtVol(sumar(filas, 'cantidad_actual')) },
    ],
  },
  sectores: {
    titulo: 'Resumen por sector',
    descripcion: 'Cobertura, distribución e incidentes de cada sector.',
    icon: MapPin,
    vista: 'v_resumen_sector',
    endpoint: 'api_sector_resumen',
    queryKey: ['reportes', 'sectores'],
    queryFn: resumenSectores,
    rowKey: (r) => r.id_sector,
    sql: `SELECT s.id_sector, s.nombre, u.nombre || ' ' || u.apellido AS responsable,
       (SELECT COUNT(*) FROM localidad l WHERE l.id_sector = s.id_sector) AS localidades,
       COUNT(d.id_distribucion) AS jornadas,
       COALESCE(SUM(d.volumen), 0) AS volumen_distribuido,
       MAX(d.fecha) AS ultima_fecha
FROM sector s
LEFT JOIN usuario u ON u.id_usuario = s.id_responsable
LEFT JOIN distribucion d ON d.id_sector = s.id_sector
GROUP BY s.id_sector, u.nombre, u.apellido;`,
    columnas: [
      { key: 'nombre', header: 'Sector', cell: (r) => <span className="font-medium">{r.nombre}</span> },
      { key: 'responsable', header: 'Responsable', cell: (r) => r.responsable ?? <span className="text-muted">Sin asignar</span> },
      { key: 'localidades', header: 'Localidades', align: 'right', cell: (r) => <span className="tabular">{r.localidades}</span> },
      { key: 'horarios', header: 'Horarios activos', align: 'right', cell: (r) => <span className="tabular">{r.horarios_activos}</span> },
      { key: 'jornadas', header: 'Jornadas', align: 'right', cell: (r) => <span className="tabular">{r.jornadas}</span> },
      { key: 'volumen', header: 'Volumen distribuido', align: 'right', cell: (r) => <span className="tabular font-semibold">{fmtVol(r.volumen_distribuido)}</span> },
      { key: 'promedio', header: 'Promedio / jornada', align: 'right', cell: (r) => num(r.volumen_promedio) },
      { key: 'ultima', header: 'Última', cell: (r) => <span className="text-sm text-muted">{r.ultima_fecha ? fmtFecha(r.ultima_fecha) : '—'}</span> },
      {
        key: 'incidentes',
        header: 'Incidentes',
        align: 'right',
        cell: (r) => (
          <span className="inline-flex items-center gap-1.5">
            {r.incidentes_abiertos > 0 && <Badge tone="orange">{r.incidentes_abiertos} abiertos</Badge>}
            <span className="tabular text-muted">{r.incidentes_total}</span>
          </span>
        ),
      },
    ],
    csv: [
      { header: 'Sector', value: (r) => r.nombre },
      { header: 'Responsable', value: (r) => r.responsable },
      { header: 'Localidades', value: (r) => r.localidades },
      { header: 'Horarios activos', value: (r) => r.horarios_activos },
      { header: 'Jornadas', value: (r) => r.jornadas },
      { header: 'Volumen distribuido (m³)', value: (r) => r.volumen_distribuido },
      { header: 'Promedio por jornada (m³)', value: (r) => r.volumen_promedio },
      { header: 'Última distribución', value: (r) => r.ultima_fecha },
      { header: 'Incidentes abiertos', value: (r) => r.incidentes_abiertos },
      { header: 'Incidentes totales', value: (r) => r.incidentes_total },
    ],
    totales: (filas) => [
      { label: 'Sectores', valor: fmtEntero(filas.length) },
      { label: 'Localidades', valor: fmtEntero(sumar(filas, 'localidades')) },
      { label: 'Volumen distribuido', valor: fmtVol(sumar(filas, 'volumen_distribuido')) },
      { label: 'Incidentes abiertos', valor: fmtEntero(sumar(filas, 'incidentes_abiertos')) },
    ],
  },
  fuentes: {
    titulo: 'Resumen por fuente',
    descripcion: 'Aporte de cada fuente de abastecimiento.',
    icon: Mountain,
    vista: 'v_resumen_fuente',
    endpoint: 'api_fuente_resumen',
    queryKey: ['reportes', 'fuentes'],
    queryFn: resumenFuentes,
    rowKey: (r) => r.id_fuente,
    sql: `SELECT f.id_fuente, f.nombre, f.ubicacion, f.activa,
       COUNT(i.id_ingreso) AS ingresos,
       COALESCE(SUM(i.volumen), 0) AS volumen_total,
       COALESCE(AVG(i.volumen), 0) AS volumen_promedio,
       MAX(i.fecha_hora) AS ultimo_ingreso
FROM fuente f
LEFT JOIN ingreso_agua i ON i.id_fuente = f.id_fuente
GROUP BY f.id_fuente;`,
    columnas: [
      { key: 'nombre', header: 'Fuente', cell: (r) => <span className="font-medium">{r.nombre}</span> },
      { key: 'ubicacion', header: 'Ubicación', cell: (r) => <span className="text-fg-2">{r.ubicacion ?? '—'}</span> },
      { key: 'ingresos', header: 'Ingresos', align: 'right', cell: (r) => <span className="tabular">{r.ingresos}</span> },
      { key: 'total', header: 'Volumen total', align: 'right', cell: (r) => <span className="tabular font-semibold">{fmtVol(r.volumen_total)}</span> },
      { key: 'promedio', header: 'Promedio', align: 'right', cell: (r) => num(r.volumen_promedio) },
      { key: 'ultimo', header: 'Último ingreso', cell: (r) => <span className="text-sm text-muted">{r.ultimo_ingreso ? fmtRelativo(r.ultimo_ingreso) : '—'}</span> },
      { key: 'estado', header: 'Estado', cell: (r) => <Badge tone={r.activa ? 'green' : 'gray'}>{r.activa ? 'Activa' : 'Inactiva'}</Badge> },
    ],
    csv: [
      { header: 'Fuente', value: (r) => r.nombre },
      { header: 'Ubicación', value: (r) => r.ubicacion },
      { header: 'Ingresos', value: (r) => r.ingresos },
      { header: 'Volumen total (m³)', value: (r) => r.volumen_total },
      { header: 'Promedio (m³)', value: (r) => r.volumen_promedio },
      { header: 'Último ingreso', value: (r) => r.ultimo_ingreso },
      { header: 'Activa', value: (r) => (r.activa ? 'Sí' : 'No') },
    ],
    totales: (filas) => [
      { label: 'Fuentes', valor: fmtEntero(filas.length) },
      { label: 'Ingresos', valor: fmtEntero(sumar(filas, 'ingresos')) },
      { label: 'Volumen total', valor: fmtVol(sumar(filas, 'volumen_total')) },
    ],
  },
}

function balance(r) {
  return Number(r.total_ingresado) + Number(r.total_traslado_entrada) - Number(r.total_traslado_salida) - Number(r.total_distribuido)
}

export default function ReportesPage() {
  const [actual, setActual] = useState('depositos')
  const rep = REPORTES[actual]
  const consulta = useQuery({ queryKey: rep.queryKey, queryFn: rep.queryFn })
  const filas = consulta.data ?? []

  return (
    <>
      <PageHeader
        title="Reportes"
        description="Resúmenes calculados en PostgreSQL: cada reporte es un endpoint que consulta una vista (JOIN + GROUP BY)."
        icon={FileChartColumn}
        actions={
          <Button variant="secondary" icon={Download} disabled={!filas.length} onClick={() => descargarCsv(`reporte_${actual}`, filas, rep.csv)}>
            Exportar CSV
          </Button>
        }
      />

      <div className="scroll-thin mb-4 overflow-x-auto">
        <Segmented
          value={actual}
          onChange={setActual}
          options={Object.entries(REPORTES).map(([value, r]) => ({ value, label: r.titulo, icon: r.icon }))}
        />
      </div>

      {filas.length > 0 && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {rep.totales(filas).map((t) => (
            <Card key={t.label} className="p-4">
              <p className="text-sm text-muted">{t.label}</p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-fg">{t.valor}</p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-semibold text-fg">{rep.titulo}</h2>
            <p className="text-sm text-muted">{rep.descripcion}</p>
          </div>
          <code className="rounded-lg bg-surface-2 px-2 py-1 text-xs text-fg-2" title={`El endpoint consulta la vista ${rep.vista}`}>
            POST /rpc/{rep.endpoint}
          </code>
        </div>
        {consulta.error ? (
          <ErrorState error={consulta.error} onRetry={consulta.refetch} />
        ) : (
          <DataTable columns={rep.columnas} rows={filas} rowKey={rep.rowKey} loading={consulta.isPending} />
        )}
        <details className="group border-t border-border">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-fg-2 hover:text-fg">
            <Code className="size-4" />
            Ver la consulta SQL de la vista (simplificada)
          </summary>
          <pre className="scroll-thin mx-5 mb-5 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-sky-100">{rep.sql}</pre>
        </details>
      </Card>
    </>
  )
}
