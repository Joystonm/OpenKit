import type { ChangeEvent, ReactNode } from 'react'

/**
 * Small shared building blocks for the security tools.
 *
 * Deliberately plain: a labelled field wrapper, a select, a text input, a
 * range slider and a checkbox row. Keeping them here means every security
 * tool speaks the same control vocabulary.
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
  mono = true,
  autoComplete = 'off',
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
  autoComplete?: string
}) {
  return (
    <Field label={label} htmlFor={htmlFor} hint={hint}>
      <input
        id={htmlFor}
        type={type}
        autoComplete={autoComplete}
        className={mono ? 'input font-mono text-[13px]' : 'input'}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => onBlur?.(e.target.value)}
      />
    </Field>
  )
}

/** A labelled textarea. */
export function TextAreaField({
  label,
  htmlFor,
  value,
  onChange,
  rows = 6,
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
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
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

/** A numbered list of results, used for token and code generators. */
export function NumberedList({
  items,
  emptyMessage,
  className = '',
}: {
  items: string[]
  emptyMessage: string
  className?: string
}) {
  if (items.length === 0) {
    return (
      <div className="flex min-h-[120px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
        {emptyMessage}
      </div>
    )
  }
  return (
    <ol className={`flex flex-col gap-1.5 ${className}`}>
      {items.map((item, index) => (
        <li
          key={`${index}-${item}`}
          className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
        >
          <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{item}</span>
        </li>
      ))}
    </ol>
  )
}

/** A prominent, coloured notice used for the honesty disclaimers. */
export function Notice({
  tone = 'yellow',
  children,
}: {
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
  children: ReactNode
}) {
  const tones: Record<string, string> = {
    yellow: 'bg-accent-yellow/40',
    blue: 'bg-accent-blue/30',
    coral: 'bg-accent-coral/25',
    mint: 'bg-accent-mint/30',
  }
  return (
    <div className={`border-2 border-ink px-3 py-2 text-[13px] leading-relaxed ${tones[tone]}`}>
      {children}
    </div>
  )
}
