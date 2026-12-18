import type { ChangeEvent, ReactNode } from 'react'

/**
 * Small shared building blocks for the productivity tools.
 *
 * Deliberately plain — a labelled field wrapper, a range slider with a
 * numeric readout and a checkbox row, all matching the OpenKit form styles.
 */

/** A labelled control. Renders the label, the control and an optional hint. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = '',
}: {
  label: string
  htmlFor: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled text input. */
export function TextField({
  label,
  htmlFor,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder,
  hint,
  mono = false,
}: {
  label: string
  htmlFor: string
  value: string
  onChange: (value: string) => void
  onBlur?: (value: string) => void
  type?: string
  placeholder?: string
  hint?: string
  mono?: boolean
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <input
        id={htmlFor}
        type={type}
        className={mono ? 'input font-mono text-[13px]' : 'input'}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onBlur?.(e.target.value)}
      />
    </Field>
  )
}

/** A labelled multi-line text input. */
export function TextAreaField({
  label,
  htmlFor,
  value,
  onChange,
  rows = 5,
  placeholder,
  hint,
}: {
  label: string
  htmlFor: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <textarea
        id={htmlFor}
        className="textarea font-mono text-[13px]"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </Field>
  )
}

/** A labelled `<select>`. */
export function SelectField<T extends string>({
  label,
  htmlFor,
  value,
  onChange,
  options,
  hint,
}: {
  label: string
  htmlFor: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <select
        id={htmlFor}
        className="select"
        value={value}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** A range slider with a live numeric readout. */
export function RangeField({
  label,
  htmlFor,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix = '',
  hint,
}: {
  label: string
  htmlFor: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  suffix?: string
  hint?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          id={htmlFor}
          type="range"
          className="h-2 flex-1 cursor-pointer appearance-none border-2 border-ink bg-card"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="w-16 shrink-0 border-2 border-ink bg-card px-2 py-1 text-center font-mono text-[12px] font-bold">
          {value}
          {suffix}
        </span>
      </div>
    </Field>
  )
}

/** A checkbox with a bold label. */
export function CheckField({
  label,
  htmlFor,
  checked,
  onChange,
  hint,
}: {
  label: string
  htmlFor: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <input
          id={htmlFor}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
        />
        <label
          className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
          htmlFor={htmlFor}
        >
          {label}
        </label>
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A "stored in this browser" note shown under the tools that persist data. */
export function LocalOnlyNote({ what }: { what: string }) {
  return (
    <p className="hint border-2 border-ink-200 bg-paper px-3 py-2">
      {what} is saved in this browser only (localStorage). It never leaves your device, and
      clearing your site data removes it.
    </p>
  )
}
