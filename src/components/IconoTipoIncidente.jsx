import { CloudRain, Construction, Droplets, Gauge, PowerOff, TriangleExclamationPoint } from 'lucide-react'

/** Icono según el nombre del tipo de incidente. */
export function IconoTipoIncidente({ nombre = '', ...props }) {
  const n = nombre.toLowerCase()
  if (n.includes('fuga')) return <Droplets {...props} />
  if (n.includes('interrup')) return <PowerOff {...props} />
  if (n.includes('daño') || n.includes('infraestructura')) return <Construction {...props} />
  if (n.includes('presi')) return <Gauge {...props} />
  if (n.includes('turbia')) return <CloudRain {...props} />
  return <TriangleExclamationPoint {...props} />
}
