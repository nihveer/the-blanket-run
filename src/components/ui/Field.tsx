import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

const control =
  'w-full rounded-md border border-night-border bg-night-deep px-3 py-2 text-ice placeholder:text-ice-muted aria-[invalid=true]:border-berry'

export function Field({
  label,
  error,
  hint,
  required,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  const id = useId()
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm text-ice">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={control}
        {...rest}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className="m-0 text-xs text-ice-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-err`} role="alert" className="m-0 text-xs text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function SelectField({
  label,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm text-ice">
        {label}
      </label>
      <select id={id} className={control} {...rest}>
        {children}
      </select>
    </div>
  )
}
