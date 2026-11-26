import {
  ArrowDownToLine,
  Braces,
  ArrowLeftRight,
  CalendarClock,
  Container,
  FileChartColumn,
  LayoutDashboard,
  MapPin,
  Mountain,
  Settings2,
  ShieldCheck,
  TriangleExclamationPoint,
  Users,
  Waypoints,
  Workflow,
} from 'lucide-react'

/**
 * Menú principal (cabecera superior). Una entrada es un enlace directo o un
 * grupo con submenú. `modulo` se usa para los permisos por rol (auth/permissions.js).
 */
export const MENU = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, modulo: 'dashboard', end: true },
  {
    label: 'Operación',
    icon: Workflow,
    items: [
      { to: '/ingresos', label: 'Ingresos de agua', descripcion: 'Agua que entra desde las fuentes', icon: ArrowDownToLine, modulo: 'ingresos' },
      { to: '/traslados', label: 'Traslados internos', descripcion: 'Movimientos entre depósitos', icon: ArrowLeftRight, modulo: 'traslados' },
      { to: '/distribucion', label: 'Distribución', descripcion: 'Entregas de agua a los sectores', icon: Waypoints, modulo: 'distribucion' },
      { to: '/incidentes', label: 'Incidentes', descripcion: 'Fugas, daños e interrupciones', icon: TriangleExclamationPoint, modulo: 'incidentes' },
    ],
  },
  {
    label: 'Infraestructura',
    icon: Container,
    items: [
      { to: '/depositos', label: 'Depósitos', descripcion: 'Tanques y su nivel actual', icon: Container, modulo: 'depositos' },
      { to: '/fuentes', label: 'Fuentes', descripcion: 'Represas, sistemas y pozos', icon: Mountain, modulo: 'fuentes' },
      { to: '/sectores', label: 'Sectores y localidades', descripcion: 'Zonas, responsables y colonias', icon: MapPin, modulo: 'sectores' },
      { to: '/horarios', label: 'Horarios de suministro', descripcion: 'Calendario semanal por sector', icon: CalendarClock, modulo: 'horarios' },
    ],
  },
  { label: 'Reportes', to: '/reportes', icon: FileChartColumn, modulo: 'reportes' },
  {
    label: 'Administración',
    icon: ShieldCheck,
    items: [
      { to: '/usuarios', label: 'Usuarios', descripcion: 'Cuentas y roles de acceso', icon: Users, modulo: 'usuarios' },
      { to: '/catalogos', label: 'Catálogos', descripcion: 'Tablas de referencia', icon: Settings2, modulo: 'catalogos' },
      { to: '/endpoints', label: 'Endpoints SQL', descripcion: 'Funciones de la API y su código', icon: Braces, modulo: 'endpoints' },
    ],
  },
]

/** Menú filtrado según los módulos que el rol puede ver. */
export function menuVisible(puedeVer) {
  return MENU.map((e) => (e.items ? { ...e, items: e.items.filter((i) => puedeVer(i.modulo)) } : e)).filter((e) =>
    e.items ? e.items.length > 0 : puedeVer(e.modulo),
  )
}

/** Nombre del grupo al que pertenece una ruta (para el encabezado de cada página). */
export function grupoDeRuta(pathname) {
  return MENU.find((e) => e.items?.some((i) => i.to === pathname))?.label ?? null
}
