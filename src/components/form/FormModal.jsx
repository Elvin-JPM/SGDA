import { useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { errorMessage } from '@/lib/errors'
import { Button } from '../ui/Button'
import { Alert } from '../ui/Misc'
import { Modal } from '../ui/Modal'

/**
 * Modal con formulario. Valida con Zod (vía react-hook-form) y, si la base de
 * datos rechaza la operación, muestra el mensaje dentro del modal.
 */
export function FormModal({
  open,
  onClose,
  title,
  description,
  icon,
  size = 'md',
  form,
  onSubmit,
  submitLabel = 'Guardar',
  children,
}) {
  const formId = useId()
  const [error, setError] = useState(null)
  const enviando = form.formState.isSubmitting

  const cerrar = () => {
    if (enviando) return
    setError(null)
    onClose()
  }

  const enviar = form.handleSubmit(async (valores) => {
    setError(null)
    try {
      await onSubmit(valores)
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <Modal
      open={open}
      onClose={cerrar}
      title={title}
      description={description}
      icon={icon}
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={cerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={enviando}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form id={formId} onSubmit={enviar} noValidate className="space-y-4">
          {error && <Alert title="No se pudo guardar">{error}</Alert>}
          {children}
        </form>
      </FormProvider>
    </Modal>
  )
}
