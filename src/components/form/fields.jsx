import { useFormContext, useWatch } from 'react-hook-form'
import { cn } from '@/lib/utils'
import { Field, Input, Select, Textarea } from '../ui/Input'

function useCampo(name) {
  const { register, formState } = useFormContext()
  const error = name.split('.').reduce((acc, k) => acc?.[k], formState.errors)?.message
  return { register, error }
}

/** Campo de texto / correo / contraseña / fecha / hora */
export function TextField({ name, label, hint, required, type = 'text', className, inputClassName, ...props }) {
  const { register, error } = useCampo(name)
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} required={required} className={className}>
      <Input id={name} type={type} aria-invalid={!!error || undefined} className={inputClassName} {...register(name)} {...props} />
    </Field>
  )
}

/** Campo numérico con unidad opcional (m³) */
export function NumberField({ name, label, hint, required, suffix, className, step = '0.01', ...props }) {
  const { register, error } = useCampo(name)
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} required={required} className={className}>
      <div className="relative">
        <Input
          id={name}
          type="number"
          inputMode="decimal"
          step={step}
          aria-invalid={!!error || undefined}
          className={cn('tabular', suffix && 'pr-12')}
          {...register(name)}
          {...props}
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{suffix}</span>
        )}
      </div>
    </Field>
  )
}

/** Lista desplegable. options: [{ value, label }] */
export function SelectField({ name, label, hint, required, options, placeholder = 'Seleccione…', className, ...props }) {
  const { register, error } = useCampo(name)
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} required={required} className={className}>
      <Select id={name} options={options} placeholder={placeholder} aria-invalid={!!error || undefined} {...register(name)} {...props} />
    </Field>
  )
}

/** Área de texto con contador de caracteres */
export function TextareaField({ name, label, hint, required, maxLength, className, ...props }) {
  const { register, error } = useCampo(name)
  const valor = useWatch({ name }) ?? ''
  return (
    <Field
      label={label}
      htmlFor={name}
      error={error}
      hint={hint ?? (maxLength ? `${String(valor).length} / ${maxLength} caracteres` : undefined)}
      required={required}
      className={className}
    >
      <Textarea id={name} maxLength={maxLength} aria-invalid={!!error || undefined} {...register(name)} {...props} />
    </Field>
  )
}

/** Interruptor booleano (activo / inactivo) */
export function SwitchField({ name, label, description, className }) {
  const { register } = useFormContext()
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/50 px-4 py-3', className)}>
      <span>
        <span className="block text-sm font-medium text-fg">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" {...register(name)} />
        <span className="h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-primary peer-focus-visible:ring-4 peer-focus-visible:ring-primary/25 dark:bg-slate-600" />
        <span className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
    </label>
  )
}

/** Opciones tipo botón (radio). options: [{ value, label, icon }] */
export function RadioCards({ name, label, options, className }) {
  const { register } = useFormContext()
  const actual = useWatch({ name })
  return (
    <fieldset className={cn('flex flex-col gap-1.5', className)}>
      {label && <legend className="mb-1.5 text-sm font-medium text-fg">{label}</legend>}
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const Icon = o.icon
          const activo = String(actual) === String(o.value)
          return (
            <label
              key={o.value}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                activo ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-fg-2 hover:bg-surface-2',
              )}
            >
              <input type="radio" value={o.value} className="sr-only" {...register(name)} />
              {Icon && <Icon className="size-4" />}
              {o.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
