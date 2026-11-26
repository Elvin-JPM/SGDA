import { Droplet } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <div className="mx-auto mb-6 grid size-16 place-items-center rounded-3xl bg-primary-soft text-primary">
          <Droplet className="size-8" />
        </div>
        <p className="text-sm font-semibold text-primary">Error 404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg">Esta página se fue por el desagüe</h1>
        <p className="mt-2 text-muted">La dirección que buscas no existe.</p>
        <Link to="/" className="mt-8 inline-block">
          <Button>Volver al inicio</Button>
        </Link>
      </div>
    </div>
  )
}
