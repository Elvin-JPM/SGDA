import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

const BASE =
  'w-full rounded-xl border border-border bg-surface px-3 text-sm text-fg shadow-xs outline-none transition placeholder:text-muted focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-red-500 aria-invalid:focus:ring-red-500/15'

export function Input({ className, ...props }) {
  return <input className={cn(BASE, 'h-10', className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return <textarea className={cn(BASE, 'min-h-24 resize-y py-2.5', className)} {...props} />
}

/** <select> nativo con estilo. options: [{ value, label }] */
export function Select({ className, options = [], placeholder, children, ...props }) {
  return (
    <div className="relative">
      <select className={cn(BASE, 'h-10 cursor-pointer appearance-none pr-9', className)} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Label({ className, ...props }) {
  return <label className={cn('text-sm font-medium text-fg', className)} {...props} />
}

/** Etiqueta + control + ayuda/error */
export function Field({ label, htmlFor, error, hint, required, className, children }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}
