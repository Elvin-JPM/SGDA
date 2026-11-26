import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { fmtCompacto, fmtFecha, fmtFechaCorta, fmtVol } from '@/lib/format'
import { ejeProps } from '@/lib/visual'
import { ChartTooltip } from './ChartParts'

/**
 * Área acumulada de dos series (ingresado vs distribuido).
 * data: [{ fecha, ingresadoAcum, distribuidoAcum }]
 */
export function AcumuladoChart({ data, series }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="fecha" {...ejeProps} tickFormatter={fmtFechaCorta} minTickGap={28} />
        <YAxis {...ejeProps} axisLine={false} tickFormatter={fmtCompacto} width={48} />
        <Tooltip
          cursor={{ stroke: 'var(--axis)', strokeWidth: 1 }}
          content={<ChartTooltip labelFormatter={fmtFecha} />}
        />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            fill={s.color}
            fillOpacity={0.1}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

const recortar = (t, n = 22) => (t.length > n ? `${t.slice(0, n - 1)}…` : t)

/**
 * Barras horizontales ordenadas (una sola serie: sin leyenda, el título la nombra).
 * data: [{ clave, total }]
 */
export function BarRanking({ data, color, nombre, valueFormatter = fmtVol, labelFormatter = fmtCompacto }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 52, bottom: 0, left: 4 }} barCategoryGap={6}>
        <CartesianGrid horizontal={false} stroke="var(--grid)" />
        <XAxis type="number" {...ejeProps} tickFormatter={fmtCompacto} />
        <YAxis
          type="category"
          dataKey="nombre"
          width={150}
          {...ejeProps}
          axisLine={false}
          tick={{ fill: 'var(--fg-2)', fontSize: 12 }}
          tickFormatter={(t) => recortar(String(t))}
        />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<ChartTooltip valueFormatter={valueFormatter} />} />
        <Bar dataKey="total" name={nombre} fill={color} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
          <LabelList dataKey="total" position="right" formatter={labelFormatter} fill="var(--fg-2)" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
