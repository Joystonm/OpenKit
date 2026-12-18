import type { ChangeEvent, ReactNode } from 'react'

/**
 * Small shared building blocks for the design tools.
 *
 * These are deliberately plain: a labelled field wrapper, a number/range pair
 * and a colour swatch. Keeping them here means every generator uses the same
 * control vocabulary without pulling in a form library.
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

/** A labelled text/number input. */
export function TextField({
  label,
  htmlFor,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder,
  hint,
  mono = true,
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

/** A checkerboard backdrop used to preview translucent colours. */
export function Checkerboard({
  children,
  className = '',
  style,
}: {
  children?: ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <div
      className={`border-2 border-ink ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(45deg, #D9D5CB 25%, transparent 25%), linear-gradient(-45deg, #D9D5CB 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #D9D5CB 75%), linear-gradient(-45deg, transparent 75%, #D9D5CB 75%)',
        backgroundSize: '16px 16px',
        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        backgroundColor: '#FFFDF7',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/** A labelled check-box row. */
export function CheckRow({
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
        <label className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide" htmlFor={htmlFor}>
          {label}
        </label>
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}
