import { Settings2 } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { CrudTable } from '@/components/CrudTable'
import { Alert, Segmented } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { CATALOGOS } from '@/config/crud'

export default function CatalogosPage() {
  const { puedeEditar } = useAuth()
  const [tabla, setTabla] = useState(CATALOGOS[0].tabla)
  const config = CATALOGOS.find((c) => c.tabla === tabla)

  return (
    <>
      <PageHeader
        title="Catálogos"
        description="Tablas de referencia que usan los demás módulos."
        icon={Settings2}
      />
      <div className="scroll-thin mb-4 overflow-x-auto">
        <Segmented
          value={tabla}
          onChange={setTabla}
          options={CATALOGOS.map((c) => ({ value: c.tabla, label: c.titulo, icon: c.icon }))}
        />
      </div>
      {['rol', 'estado_incidente', 'prioridad'].includes(tabla) && (
        <Alert tone="info" className="mb-4">
          Los registros iniciales de esta tabla (IDs 1 a 4) los usa la lógica de la aplicación (permisos por rol, estados del tablero y
          prioridad crítica). Puedes renombrarlos, pero no conviene eliminarlos.
        </Alert>
      )}
      {/* key: reinicia el formulario al cambiar de catálogo */}
      <CrudTable key={tabla} config={config} editable={puedeEditar('catalogos')} />
    </>
  )
}
