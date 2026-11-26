import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { eachDayOfInterval, format, getISODay, parseISO } from 'date-fns'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  Container,
  Droplets,
  MapPin,
  TriangleExclamationPoint,
  Waypoints,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/AuthContext'
import { ChartCard, Legend } from '@/components/charts/ChartParts'
import { AcumuladoChart, BarRanking } from '@/components/charts/Charts'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/Misc'
import { Meter, StatCard } from '@/components/ui/StatCard'
import { esFaltaSetup } from '@/lib/errors'
import {
  DIAS,
  fmtEntero,
  fmtFecha,
  fmtFechaLarga,
  fmtHora,
  fmtPct,
  fmtRelativo,
  fmtVol,
  hoyISO,
  rangoPreset,
} from '@/lib/format'
import { estiloPrioridad, nivelDeposito } from '@/lib/visual'
import { IconoTipoIncidente } from '@/components/IconoTipoIncidente'
import { nombreCompleto, persona } from '@/lib/utils'
import {
  distribucionPorSector,
  incidentesAbiertos,
  incidentesPorTipo,
  ingresosPorFuente,
  movimientoDiario,
  obtenerKpis,
  suministroDelDia,
} from '@/services/dashboard'
import { listarEstadoDepositos } from '@/services/infraestructura'

const PERIODOS = [
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: '90d', label: '90 días' },
  { value: 'todo', label: 'Todo' },
]

const SERIES = [
  { key: 'ingresadoAcum', label: 'Ingresado', color: 'var(--chart-1)' },
  { key: 'distribuidoAcum', label: 'Distribuido', color: 'var(--chart-2)' },
]

/** Completa los días sin movimientos y calcula los acumulados. */
function serieAcumulada(filas, desde, hasta) {
  if (!filas.length) return []
  const mapa = new Map(filas.map((f) => [f.fecha, f]))
  const dias = eachDayOfInterval({ start: parseISO(desde || filas[0].fecha), end: parseISO(hasta || filas.at(-1).fecha) })
  let ing = 0
  let dis = 0
  return dias.map((d) => {
    const clave = format(d, 'yyyy-MM-dd')
    const f = mapa.get(clave)
    const ingresado = Number(f?.ingresado ?? 0)
    const distribuido = Number(f?.distribuido ?? 0)
    ing += ingresado
    dis += distribuido
    return { fecha: clave, ingresado, distribuido, ingresadoAcum: ing, distribuidoAcum: dis }
  })
}

function enCurso(inicio, fin) {
  const ahora = format(new Date(), 'HH:mm:ss')
  return ahora >= inicio && ahora <= fin
}

export default function DashboardPage() {
  const { usuario } = useAuth()
  const [periodo, setPeriodo] = useState('30d')
  const rango = useMemo(() => rangoPreset(periodo), [periodo])
  const opts = { placeholderData: keepPreviousData }

  const kpis = useQuery({ queryKey: ['dashboard', 'kpis', rango], queryFn: () => obtenerKpis(rango), ...opts })
  const diario = useQuery({ queryKey: ['dashboard', 'diario', rango], queryFn: () => movimientoDiario(rango), ...opts })
  const fuentes = useQuery({ queryKey: ['dashboard', 'fuentes', rango], queryFn: () => ingresosPorFuente(rango), ...opts })
  const sectores = useQuery({ queryKey: ['dashboard', 'sectores', rango], queryFn: () => distribucionPorSector(rango), ...opts })
  const tipos = useQuery({ queryKey: ['dashboard', 'tipos', rango], queryFn: () => incidentesPorTipo(rango), ...opts })
  const abiertos = useQuery({ queryKey: ['dashboard', 'abiertos'], queryFn: () => incidentesAbiertos(6) })
  const depositos = useQuery({ queryKey: ['depositos', 'estado'], queryFn: listarEstadoDepositos })
  const [hoy] = useState(hoyISO)
  const dia = getISODay(parseISO(hoy))
  const suministro = useQuery({ queryKey: ['dashboard', 'suministro', dia], queryFn: () => suministroDelDia(dia) })

  const serie = useMemo(() => serieAcumulada(diario.data ?? [], rango.desde, rango.desde ? rango.hasta : ''), [diario.data, rango])
  const k = kpis.data
  const pctAlmacen = k && Number(k.capacidad_total) ? (Number(k.almacenamiento_actual) / Number(k.capacidad_total)) * 100 : 0

  const errorSetup = [kpis.error, diario.error, depositos.error].find(esFaltaSetup)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">{fmtFechaLarga(hoy)}</p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-fg">
            Hola, {usuario?.nombre?.split(' ')[0]} 👋
          </h1>
          <p className="mt-0.5 text-sm text-muted">Así está el sistema de abastecimiento.</p>
        </div>
        <Segmented value={periodo} onChange={setPeriodo} options={PERIODOS} />
      </div>

      {errorSetup && (
        <Card className="border-amber-300 dark:border-amber-500/40">
          <ErrorState error={errorSetup} />
        </Card>
      )}

      {/* Indicadores */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          className="sm:col-span-2 xl:col-span-1"
          label="Agua almacenada"
          icon={Droplets}
          loading={kpis.isPending}
          value={fmtVol(k?.almacenamiento_actual)}
          detail={`${fmtPct(pctAlmacen)} de ${fmtVol(k?.capacidad_total)}`}
        >
          <Meter value={pctAlmacen} className="mt-3" label="Capacidad utilizada" />
        </StatCard>
        <StatCard
          label="Ingresado"
          icon={ArrowDownToLine}
          accent="var(--chart-1)"
          loading={kpis.isPending}
          value={fmtVol(k?.volumen_ingresado)}
          detail={`${fmtEntero(k?.registros_ingreso)} registros de ingreso`}
        />
        <StatCard
          label="Distribuido"
          icon={Waypoints}
          accent="var(--chart-2)"
          loading={kpis.isPending}
          value={fmtVol(k?.volumen_distribuido)}
          detail={`${fmtEntero(k?.jornadas_distribucion)} jornadas de distribución`}
        />
        <StatCard
          label="Trasladado entre depósitos"
          icon={ArrowLeftRight}
          accent="var(--chart-3)"
          loading={kpis.isPending}
          value={fmtVol(k?.volumen_trasladado)}
          detail={`${fmtEntero(k?.registros_traslado)} traslados internos`}
        />
        <StatCard
          label="Incidentes abiertos"
          icon={TriangleExclamationPoint}
          accent="var(--serious)"
          loading={kpis.isPending}
          value={fmtEntero(k?.incidentes_abiertos)}
          detail={`${fmtEntero(k?.incidentes_criticos)} críticos · ${fmtEntero(k?.incidentes_resueltos_periodo)} resueltos en el periodo`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Ingreso vs. distribución acumulados"
          description="Volumen acumulado día a día en el periodo seleccionado"
          loading={diario.isPending}
          height={300}
          legend={<Legend items={SERIES.map((s) => ({ label: s.label, color: s.color, line: true }))} />}
          table={{
            rows: serie,
            columns: [
              { header: 'Fecha', value: (r) => fmtFecha(r.fecha) },
              { header: 'Ingresado', value: (r) => fmtVol(r.ingresado), align: 'right' },
              { header: 'Distribuido', value: (r) => fmtVol(r.distribuido), align: 'right' },
              { header: 'Ingresado acum.', value: (r) => fmtVol(r.ingresadoAcum), align: 'right' },
              { header: 'Distribuido acum.', value: (r) => fmtVol(r.distribuidoAcum), align: 'right' },
            ],
          }}
        >
          {serie.length ? (
            <AcumuladoChart data={serie} series={SERIES} />
          ) : (
            <EmptyState title="Sin movimientos en el periodo" description="Prueba con un rango de fechas más amplio." />
          )}
        </ChartCard>

        <NivelesDepositos consulta={depositos} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <ChartCard
          title="Ingresos por fuente"
          description="Volumen aportado en el periodo"
          loading={fuentes.isPending}
          height={220}
          table={{
            rows: fuentes.data ?? [],
            columns: [
              { header: 'Fuente', value: (r) => r.nombre },
              { header: 'Registros', value: (r) => r.cantidad, align: 'right' },
              { header: 'Volumen', value: (r) => fmtVol(r.total), align: 'right' },
            ],
          }}
        >
          {fuentes.data?.length ? (
            <BarRanking data={fuentes.data} color="var(--chart-1)" nombre="Ingresado" />
          ) : (
            <EmptyState title="Sin ingresos en el periodo" />
          )}
        </ChartCard>

        <ChartCard
          title="Distribución por sector"
          description="Volumen entregado en el periodo"
          loading={sectores.isPending}
          height={220}
          table={{
            rows: sectores.data ?? [],
            columns: [
              { header: 'Sector', value: (r) => r.nombre },
              { header: 'Jornadas', value: (r) => r.cantidad, align: 'right' },
              { header: 'Volumen', value: (r) => fmtVol(r.total), align: 'right' },
            ],
          }}
        >
          {sectores.data?.length ? (
            <BarRanking data={sectores.data} color="var(--chart-2)" nombre="Distribuido" />
          ) : (
            <EmptyState title="Sin distribución en el periodo" />
          )}
        </ChartCard>

        <ChartCard
          className="lg:col-span-2 xl:col-span-1"
          title="Incidentes por tipo"
          description="Reportados en el periodo"
          loading={tipos.isPending}
          height={220}
          table={{
            rows: tipos.data ?? [],
            columns: [
              { header: 'Tipo', value: (r) => r.nombre },
              { header: 'Incidentes', value: (r) => r.total, align: 'right' },
            ],
          }}
        >
          {tipos.data?.length ? (
            <BarRanking
              data={tipos.data}
              color="var(--chart-4)"
              nombre="Incidentes"
              valueFormatter={(v) => `${v} incidentes`}
              labelFormatter={(v) => v}
            />
          ) : (
            <EmptyState title="Sin incidentes en el periodo" />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SuministroHoy consulta={suministro} dia={dia} />
        <IncidentesAbiertos consulta={abiertos} />
      </div>
    </div>
  )
}

function NivelesDepositos({ consulta }) {
  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Nivel de depósitos"
        description="Cantidad actual frente a la capacidad"
        icon={Container}
        actions={
          <Link to="/depositos" className="text-sm font-medium text-primary hover:underline">
            Ver todos
          </Link>
        }
      />
      <div className="flex-1 space-y-4 p-5">
        {consulta.isPending
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)
          : (consulta.data ?? [])
              .filter((d) => d.activo)
              .map((d) => {
                const nivel = nivelDeposito(d.porcentaje)
                const Icono = nivel.icon
                return (
                  <div key={d.id_deposito}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium text-fg">{d.nombre}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {nivel.clave !== 'normal' && (
                          <Badge tone={nivel.tone} icon={Icono}>
                            {nivel.etiqueta}
                          </Badge>
                        )}
                        <span className="tabular font-semibold text-fg">{fmtPct(d.porcentaje)}</span>
                      </span>
                    </div>
                    <Meter value={d.porcentaje} color={nivel.color} label={d.nombre} />
                    <p className="tabular mt-1 text-xs text-muted">
                      {fmtVol(d.cantidad_actual)} / {fmtVol(d.capacidad_maxima)}
                    </p>
                  </div>
                )
              })}
      </div>
    </Card>
  )
}

function SuministroHoy({ consulta, dia }) {
  return (
    <Card>
      <CardHeader
        title={`Suministro de hoy · ${DIAS[dia]}`}
        description="Sectores con horario programado para hoy"
        icon={CalendarClock}
        actions={
          <Link to="/horarios" className="text-sm font-medium text-primary hover:underline">
            Horarios
          </Link>
        }
      />
      <div className="p-5">
        {consulta.isPending ? (
          <Skeleton className="h-24" />
        ) : !consulta.data?.length ? (
          <EmptyState icon={CalendarClock} title="Ningún sector recibe agua hoy" description="Revisa la programación semanal en Horarios." />
        ) : (
          <ul className="divide-y divide-border">
            {consulta.data.map((h) => {
              const activo = enCurso(h.hora_inicio, h.hora_fin)
              return (
                <li key={h.id_horario} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                    <MapPin className="size-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-fg">{h.sector}</p>
                    <p className="text-sm text-muted">Responsable: {nombreCompleto(persona(h, 'responsable'))}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-sm font-medium text-fg">
                      {fmtHora(h.hora_inicio)} – {fmtHora(h.hora_fin)}
                    </p>
                    {activo ? <Badge tone="green">En curso</Badge> : <span className="text-xs text-muted">Programado</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}

function IncidentesAbiertos({ consulta }) {
  return (
    <Card>
      <CardHeader
        title="Incidentes abiertos"
        description="Pendientes y en atención, los más urgentes primero"
        icon={TriangleExclamationPoint}
        actions={
          <Link to="/incidentes" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Tablero <ArrowRight className="size-3.5" />
          </Link>
        }
      />
      <div className="p-5">
        {consulta.isPending ? (
          <Skeleton className="h-24" />
        ) : consulta.error ? (
          <ErrorState error={consulta.error} />
        ) : !consulta.data?.length ? (
          <EmptyState title="Sin incidentes abiertos" description="Todo en orden por ahora." />
        ) : (
          <ul className="divide-y divide-border">
            {consulta.data.map((i) => {
              const prio = estiloPrioridad(i.id_prioridad)
              return (
                <li key={i.id_incidente} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-fg-2">
                    <IconoTipoIncidente nombre={i.tipo} className="size-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-fg">{i.tipo}</p>
                      <Badge tone={prio.tone} icon={prio.icon}>
                        {i.prioridad}
                      </Badge>
                      <Badge tone={i.id_estado === 1 ? 'amber' : 'blue'}>{i.estado}</Badge>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm text-fg-2">{i.descripcion}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {i.deposito ?? i.sector} · {fmtRelativo(i.fecha)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}
