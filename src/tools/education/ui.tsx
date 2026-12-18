import { useId } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'

/**
 * Small shared UI primitives for the education tools.
 *
 * Every input rendered here has a real `<label htmlFor>` so the tools stay
 * accessible, and every control keeps its own stable id.
 */

interface BaseFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  id?: string
  placeholder?: string
  className?: string
}

export function Field({
  label,
  value,
  onChange,
  hint,
  id,
  placeholder,
  className,
  type = 'text',
  min,
  max,
  step,
}: BaseFieldProps & {
  type?: string
  min?: number
  max?: number
  step?: number
}) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={fieldId}>
        {label}
      </label>
      <input
        id={fieldId}
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  id,
  className,
}: BaseFieldProps & { options: { value: string; label: string }[] }) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={fieldId}>
        {label}
      </label>
      <select id={fieldId} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

export function TextAreaField({
  label,
  value,
  onChange,
  hint,
  id,
  placeholder,
  rows = 6,
  className,
}: BaseFieldProps & { rows?: number }) {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={fieldId}>
        {label}
      </label>
      <textarea
        id={fieldId}
        className="textarea font-mono text-[13px]"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A bordered, scrollable wrapper for wide tables. */
export function TableWrap({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('max-w-full overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  )
}

/** A short section heading used inside the output panel. */
export function SubHead({ children }: { children: ReactNode }) {
  return (
    <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">{children}</h3>
  )
}

/** A single label/value line, used for step-by-step working. */
export function StepLine({ children }: { children: ReactNode }) {
  return <div className="border-l-4 border-ink pl-3 text-sm leading-relaxed">{children}</div>
}
