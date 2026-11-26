import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { RequireAuth, RequirePermiso } from '@/auth/guards'
import { AppLayout } from '@/components/layout/AppLayout'
import { Spinner } from '@/components/ui/Misc'
import { supabaseConfigError } from '@/lib/supabase'
import { ConfigErrorPage } from '@/pages/ConfigErrorPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Carga diferida: cada página se descarga solo cuando se visita
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const DepositosPage = lazy(() => import('@/pages/DepositosPage'))
const IngresosPage = lazy(() => import('@/pages/IngresosPage'))
const TrasladosPage = lazy(() => import('@/pages/TrasladosPage'))
const DistribucionPage = lazy(() => import('@/pages/DistribucionPage'))
const IncidentesPage = lazy(() => import('@/pages/IncidentesPage'))
const SectoresPage = lazy(() => import('@/pages/SectoresPage'))
const HorariosPage = lazy(() => import('@/pages/HorariosPage'))
const FuentesPage = lazy(() => import('@/pages/FuentesPage'))
const UsuariosPage = lazy(() => import('@/pages/UsuariosPage'))
const CatalogosPage = lazy(() => import('@/pages/CatalogosPage'))
const ReportesPage = lazy(() => import('@/pages/ReportesPage'))
const DiagnosticoPage = lazy(() => import('@/pages/DiagnosticoPage'))
const EndpointsPage = lazy(() => import('@/pages/EndpointsPage'))

const RUTAS = [
  { path: 'depositos', modulo: 'depositos', Page: DepositosPage },
  { path: 'ingresos', modulo: 'ingresos', Page: IngresosPage },
  { path: 'traslados', modulo: 'traslados', Page: TrasladosPage },
  { path: 'distribucion', modulo: 'distribucion', Page: DistribucionPage },
  { path: 'incidentes', modulo: 'incidentes', Page: IncidentesPage },
  { path: 'sectores', modulo: 'sectores', Page: SectoresPage },
  { path: 'horarios', modulo: 'horarios', Page: HorariosPage },
  { path: 'fuentes', modulo: 'fuentes', Page: FuentesPage },
  { path: 'usuarios', modulo: 'usuarios', Page: UsuariosPage },
  { path: 'catalogos', modulo: 'catalogos', Page: CatalogosPage },
  { path: 'reportes', modulo: 'reportes', Page: ReportesPage },
  { path: 'endpoints', modulo: 'endpoints', Page: EndpointsPage },
]

export default function App() {
  if (supabaseConfigError) return <ConfigErrorPage mensaje={supabaseConfigError} />

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        {/* Disponible sin sesión: sirve para revisar la conexión antes del primer login */}
        <Route
          path="/diagnostico"
          element={
            <Suspense fallback={<Spinner className="py-24" />}>
              <DiagnosticoPage />
            </Suspense>
          }
        />
        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          {RUTAS.map(({ path, modulo, Page }) => (
            <Route
              key={path}
              path={path}
              element={
                <RequirePermiso modulo={modulo}>
                  <Page />
                </RequirePermiso>
              }
            />
          ))}
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
