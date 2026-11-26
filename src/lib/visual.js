import {
  ArrowDown,
  ArrowUp,
  Ban,
  ChevronsUp,
  CircleCheck,
  CircleX,
  Clock,
  Gauge,
  Minus,
  TriangleExclamationPoint,
  Wrench,
} from 'lucide-react'

/** Nivel de un depósito según su % de llenado: color + icono + etiqueta (nunca solo color). */
export function nivelDeposito(porcentaje) {
  const p = Number(porcentaje) || 0
  if (p < 20) return { clave: 'critico', etiqueta: 'Crítico', color: 'var(--critical)', tone: 'red', icon: CircleX }
  if (p < 40) return { clave: 'bajo', etiqueta: 'Bajo', color: 'var(--warning)', tone: 'amber', icon: TriangleExclamationPoint }
  if (p > 90) return { clave: 'lleno', etiqueta: 'Casi lleno', color: 'var(--chart-1)', tone: 'blue', icon: Gauge }
  return { clave: 'normal', etiqueta: 'Normal', color: 'var(--chart-1)', tone: 'green', icon: CircleCheck }
}

const PRIORIDADES = {
  1: { tone: 'gray', icon: ArrowDown },
  2: { tone: 'blue', icon: Minus },
  3: { tone: 'orange', icon: ArrowUp },
  4: { tone: 'red', icon: ChevronsUp },
}
export const estiloPrioridad = (id) => PRIORIDADES[id] ?? { tone: 'gray', icon: Minus }

const ESTADOS = {
  1: { tone: 'amber', icon: Clock, color: 'var(--warning)' },
  2: { tone: 'blue', icon: Wrench, color: 'var(--chart-1)' },
  3: { tone: 'green', icon: CircleCheck, color: 'var(--good)' },
  4: { tone: 'gray', icon: Ban, color: 'var(--muted)' },
}
export const estiloEstado = (id) => ESTADOS[id] ?? { tone: 'gray', icon: Clock, color: 'var(--muted)' }


/** Propiedades comunes de ejes y cuadrícula para Recharts (discretos) */
export const ejeProps = {
  stroke: 'var(--axis)',
  tick: { fill: 'var(--muted)', fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: 'var(--grid)' },
}
