import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

/**
 * Estado de un modal con formulario de crear/editar.
 *   const modal = useFormModal(esquemaZod, (fila) => valoresIniciales)
 *   modal.abrir()        → crear
 *   modal.abrir(fila)    → editar (modal.editando = fila)
 */
export function useFormModal(schema, valoresIniciales) {
  const form = useForm({ resolver: zodResolver(schema), mode: 'onTouched' })
  const [estado, setEstado] = useState({ abierto: false, fila: null })

  const { reset } = form
  const abrir = useCallback(
    (fila = null, extra) => {
      reset(valoresIniciales(fila, extra))
      setEstado({ abierto: true, fila })
    },
    [reset, valoresIniciales],
  )
  const cerrar = useCallback(() => setEstado((e) => ({ ...e, abierto: false })), [])

  return { form, abierto: estado.abierto, editando: estado.fila, abrir, cerrar }
}
