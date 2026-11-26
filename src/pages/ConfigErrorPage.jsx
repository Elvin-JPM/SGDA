import { Plug } from 'lucide-react'
import { Brand } from '@/components/layout/Brand'

/** Se muestra si faltan las variables de entorno de Supabase. */
export function ConfigErrorPage({ mensaje }) {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-xl rounded-3xl border border-border bg-surface p-8 shadow-xl">
        <Brand tone="dark" className="mb-8" />
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
          <Plug className="size-6" />
        </div>
        <h1 className="text-xl font-semibold text-fg">Falta configurar la conexión con Supabase</h1>
        <p className="mt-2 text-sm text-fg-2">{mensaje}</p>
        <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-fg-2">
          <li>
            Crea el archivo <code className="rounded bg-surface-2 px-1.5 py-0.5">.env.local</code> en la raíz del proyecto (puedes copiar{' '}
            <code className="rounded bg-surface-2 px-1.5 py-0.5">.env.example</code>).
          </li>
          <li>Copia la URL y la clave publishable desde Supabase → Project Settings → API Keys.</li>
          <li>
            Reinicia el servidor de desarrollo (<code className="rounded bg-surface-2 px-1.5 py-0.5">npm run dev</code>).
          </li>
        </ol>
        <pre className="mt-6 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-100">
{`VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}
        </pre>
      </div>
    </div>
  )
}
