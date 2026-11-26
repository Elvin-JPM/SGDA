import { useQuery } from '@tanstack/react-query'
import { differenceInMinutes, getISODay, parseISO } from 'date-fns'
import { CalendarClock, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import { FormModal } from '@/components/form/FormModal'
import { SelectField, SwitchField, TextField } from '@/components/form/fields'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Misc'
import { PageHeader } from '@/components/ui/PageHeader'
import { useFormModal } from '@/hooks/useFormModal'
import { opciones, useLookup } from '@/hooks/useLookup'
import { useMutacion } from '@/hooks/useMutacion'
import { errorMessage } from '@/lib/errors'
import { aInputHora, DIAS, DIAS_CORTOS, fmtHora, hoyISO } from '@/lib/format'
import { hora, horaMayor, id } from '@/lib/schemas'
import { cn } from '@/lib/utils'
import { horarios as servicioHorarios } from '@/services/crud'
import { listarHorarios } from '@/services/infraestructura'

const schema = z
  .object({
    id_sector: id('Seleccione el sector'),
    dia_semana: z.coerce.number().int().min(1, 'Seleccione el día').max(7, 'Seleccione el día'),
    hora_inicio: hora('La hora de inicio'),
    hora_fin: hora('La hora de fin'),
    activo: z.boolean(),
  })
  // Igual que el CHECK chk_horario_horas
  .refine((v) => horaMayor(v.hora_fin, v.hora_inicio), { path: ['hora_fin'], message: 'Debe ser posterior a la hora de inicio' })

const valoresIniciales = (h, extra) =>
  h
    ? { id_sector: h.id_sector, dia_semana: h.dia_semana, hora_inicio: aInputHora(h.hora_inicio), hora_fin: aInputHora(h.hora_fin), activo: h.activo }
    : { id_sector: extra?.id_sector ?? '', dia_semana: extra?.dia_semana ?? '', hora_inicio: '06:00', hora_fin: '14:00', activo: true }

const DIAS_SEMANA = [1, 2, 3, 4, 5, 6, 7]
const minutos = (h) => differenceInMinutes(parseISO(`2000-01-01T${h.hora_fin}`), parseISO(`2000-01-01T${h.hora_inicio}`))

export default function HorariosPage() {
  const { puedeEditar } = useAuth()
  const editable = puedeEditar('horarios')
  const consulta = useQuery({ queryKey: ['horarios'], queryFn: listarHorarios })
  const { data: sectores = [] } = useLookup('sector')
  const [hoy] = useState(() => getISODay(parseISO(hoyISO())))

  const modal = useFormModal(schema, valoresIniciales)
  const [eliminando, setEliminando] = useState(null)
  const e = modal.editando

  const guardar = useMutacion(
    (v) => (e ? servicioHorarios.actualizar(e.id_horario, v) : servicioHorarios.crear(v)),
    { tablas: ['horario_suministro'], exito: e ? 'Horario actualizado' : 'Horario creado', onSuccess: modal.cerrar },
  )
  const borrar = useMutacion((h) => servicioHorarios.eliminar(h.id_horario), {
    tablas: ['horario_suministro'],
    exito: 'Horario eliminado',
    onSuccess: () => setEliminando(null),
  })

  const horarios = consulta.data ?? []
  const filas = sectores.filter((s) => s.activo || horarios.some((h) => h.id_sector === s.id_sector))

  return (
    <>
      <PageHeader
        title="Horarios de suministro"
        description="Programación semanal: qué días y en qué horario recibe agua cada sector."
        icon={CalendarClock}
        actions={editable && <Button icon={Plus} onClick={() => modal.abrir()}>Nuevo horario</Button>}
      />

      <Card className="overflow-hidden">
        {consulta.error ? (
          <ErrorState error={consulta.error} onRetry={consulta.refetch} />
        ) : consulta.isPending ? (
          <Skeleton className="m-5 h-80" />
        ) : !filas.length ? (
          <EmptyState icon={CalendarClock} title="No hay sectores registrados" />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead>
                <tr className="bg-surface-2">
                  <th className="w-48 border-b border-border px-4 py-3 text-left text-xs font-semibold tracking-wide text-muted uppercase">Sector</th>
                  {DIAS_SEMANA.map((d) => (
                    <th
                      key={d}
                      className={cn(
                        'border-b border-l border-border px-2 py-3 text-center text-xs font-semibold tracking-wide uppercase',
                        d === hoy ? 'bg-primary-soft text-primary' : 'text-muted',
                      )}
                    >
                      {DIAS_CORTOS[d]}
                      {d === hoy && <span className="ml-1 normal-case">· hoy</span>}
                    </th>
                  ))}
                  <th className="border-b border-l border-border px-3 py-3 text-right text-xs font-semibold tracking-wide text-muted uppercase">Horas/sem.</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((s) => {
                  const propios = horarios.filter((h) => h.id_sector === s.id_sector)
                  const horasSemana = propios.filter((h) => h.activo).reduce((a, h) => a + minutos(h), 0) / 60
                  return (
                    <tr key={s.id_sector} className="group">
                      <td className="border-b border-border px-4 py-3 font-medium text-fg">
                        {s.nombre}
                        {!s.activo && <span className="ml-2 text-xs font-normal text-muted">(inactivo)</span>}
                      </td>
                      {DIAS_SEMANA.map((d) => {
                        const delDia = propios.filter((h) => h.dia_semana === d)
                        return (
                          <td key={d} className={cn('h-20 border-b border-l border-border p-1.5 align-top', d === hoy && 'bg-primary-soft/40')}>
                            <div className="flex h-full flex-col gap-1">
                              {delDia.map((h) => (
                                <button
                                  key={h.id_horario}
                                  type="button"
                                  disabled={!editable}
                                  onClick={() => modal.abrir(h)}
                                  title={`${DIAS[d]} ${fmtHora(h.hora_inicio)}–${fmtHora(h.hora_fin)}${h.activo ? '' : ' (inactivo)'}`}
                                  className={cn(
                                    'tabular w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition enabled:cursor-pointer',
                                    h.activo
                                      ? 'bg-linear-to-br from-sky-500 to-blue-600 text-white shadow-sm enabled:hover:brightness-110'
                                      : 'border border-dashed border-border text-muted line-through enabled:hover:bg-surface-2',
                                  )}
                                >
                                  {fmtHora(h.hora_inicio)}–{fmtHora(h.hora_fin)}
                                </button>
                              ))}
                              {editable && (
                                <button
                                  type="button"
                                  onClick={() => modal.abrir(null, { id_sector: s.id_sector, dia_semana: d })}
                                  className="grid flex-1 cursor-pointer place-items-center rounded-lg border border-dashed border-transparent text-muted opacity-0 transition group-hover:opacity-100 hover:border-border hover:bg-surface-2 focus-visible:opacity-100"
                                  aria-label={`Agregar horario el ${DIAS[d]} para ${s.nombre}`}
                                >
                                  <Plus className="size-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )
                      })}
                      <td className="tabular border-b border-l border-border px-3 py-3 text-right font-semibold text-fg">{horasSemana.toLocaleString('es-HN')} h</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-muted">
        Los bloques punteados son horarios inactivos. {editable && 'Pasa el cursor sobre una celda vacía para agregar un horario.'}
      </p>

      <FormModal
        open={modal.abierto}
        onClose={modal.cerrar}
        title={e ? 'Editar horario' : 'Nuevo horario de suministro'}
        icon={CalendarClock}
        form={modal.form}
        onSubmit={(v) => guardar.mutateAsync(v)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField name="id_sector" label="Sector" required options={opciones(sectores, 'id_sector', 'nombre', { soloActivos: true, incluir: e?.id_sector })} />
          <SelectField name="dia_semana" label="Día" required options={DIAS_SEMANA.map((d) => ({ value: d, label: DIAS[d] }))} />
          <TextField name="hora_inicio" type="time" label="Hora de inicio" required />
          <TextField name="hora_fin" type="time" label="Hora de fin" required />
        </div>
        <SwitchField name="activo" label="Horario activo" />
        {e && (
          <div className="border-t border-border pt-4">
            <Button
              variant="danger-ghost"
              size="sm"
              icon={Trash}
              onClick={() => {
                modal.cerrar()
                setEliminando(e)
              }}
            >
              Eliminar horario
            </Button>
          </div>
        )}
      </FormModal>

      <ConfirmDialog
        open={!!eliminando}
        onClose={() => setEliminando(null)}
        loading={borrar.isPending}
        message={
          <p>
            Se eliminará el horario del <b className="text-fg">{DIAS[eliminando?.dia_semana]}</b> ({fmtHora(eliminando?.hora_inicio)}–
            {fmtHora(eliminando?.hora_fin)}) de {eliminando?.sector}.
          </p>
        }
        onConfirm={() =>
          borrar.mutate(eliminando, {
            onError: (err) => {
              toast.error(errorMessage(err))
              setEliminando(null)
            },
          })
        }
      />
    </>
  )
}
