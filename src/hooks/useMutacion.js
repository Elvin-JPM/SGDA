import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { invalidarTabla } from '@/lib/queryClient'

/**
 * useMutation + refresco de las consultas de las tablas afectadas + aviso.
 *   const crear = useMutacion(crearIngreso, { tablas: ['ingreso_agua'], exito: 'Ingreso registrado' })
 *   await crear.mutateAsync(valores)
 */
export function useMutacion(mutationFn, { tablas = [], exito, onSuccess } = {}) {
  return useMutation({
    mutationFn,
    onSuccess: (data, variables) => {
      tablas.forEach(invalidarTabla)
      if (exito) toast.success(typeof exito === 'function' ? exito(data, variables) : exito)
      onSuccess?.(data, variables)
    },
  })
}
