import { TriangleExclamationPoint } from 'lucide-react'
import { Button } from './Button'
import { Modal } from './Modal'

/** Confirmación para acciones destructivas (eliminar). */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = '¿Eliminar registro?',
  message,
  confirmLabel = 'Eliminar',
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
          <TriangleExclamationPoint className="size-5" />
        </div>
        <div className="space-y-1 text-sm text-fg-2">
          {message}
          <p className="text-muted">Esta acción no se puede deshacer.</p>
        </div>
      </div>
    </Modal>
  )
}
