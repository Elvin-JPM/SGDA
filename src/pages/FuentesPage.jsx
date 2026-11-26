import { useQuery } from '@tanstack/react-query'
import { Mountain } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { CrudTable } from '@/components/CrudTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { CONFIG_FUENTE } from '@/config/crud'
import { fmtEntero, fmtRelativo, fmtVol } from '@/lib/format'
import { resumenFuentes } from '@/services/infraestructura'

export default function FuentesPage() {
  const { puedeEditar } = useAuth()
  // Totales por fuente desde la vista v_resumen_fuente
  const resumen = useQuery({ queryKey: ['reportes', 'fuentes'], queryFn: resumenFuentes })
  const porId = new Map((resumen.data ?? []).map((r) => [r.id_fuente, r]))

  const columnasExtra = [
    { key: 'ingresos', header: 'Ingresos', align: 'right', cell: (f) => <span className="tabular">{fmtEntero(porId.get(f.id_fuente)?.ingresos)}</span> },
    {
      key: 'volumen',
      header: 'Volumen aportado',
      align: 'right',
      cell: (f) => <span className="tabular font-semibold">{fmtVol(porId.get(f.id_fuente)?.volumen_total)}</span>,
    },
    {
      key: 'ultimo',
      header: 'Último ingreso',
      cell: (f) => {
        const u = porId.get(f.id_fuente)?.ultimo_ingreso
        return <span className="text-sm text-muted">{u ? fmtRelativo(u) : '—'}</span>
      },
    },
  ]

  return (
    <>
      <PageHeader
        title="Fuentes de abastecimiento"
        description="Represas, sistemas y pozos de donde proviene el agua."
        icon={Mountain}
      />
      <CrudTable config={CONFIG_FUENTE} editable={puedeEditar('fuentes')} columnasExtra={columnasExtra} />
    </>
  )
}
