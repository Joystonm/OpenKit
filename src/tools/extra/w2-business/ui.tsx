import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Small form primitives shared by the wave-two business tools.
 *
 * The house components (`ToolInput`, `ToolTextArea`) cover most needs, but a
 * few of these tools need number fields, selects and multi-line labels, so
 * they are implemented locally rather than editing shared components.
 */

let counter = 0

/** Generate a stable-ish unique id for a field. */
export function fieldId(prefix: string): string {
  counter += 1
  return `${prefix}-${counter}`
}

/** A labelled text input. */
export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  className,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled number input. */
export function NumberField({
  id,
  label,
  value,
  onChange,
  step = 1,
  min,
  max,
  placeholder,
  hint,
  className,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  step?: number
  min?: number
  max?: number
  placeholder?: string
  hint?: string
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className="input"
        value={value}
        step={step}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled textarea. */
export function TextAreaField({
  id,
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
  hint,
  className,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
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

/** A labelled select. */
export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  hint?: string
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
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

/** A bordered group with a small heading. */
export function Fieldset({
  title,
  children,
  accent = 'yellow',
  action,
  className,
}: {
  title: string
  children: ReactNode
  accent?: 'yellow' | 'blue' | 'coral' | 'mint'
  action?: ReactNode
  className?: string
}) {
  const accentClass: Record<string, string> = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <fieldset className={clsx('min-w-0 border-2 border-ink bg-card p-3', className)}>
      <legend className={clsx('px-2 font-display text-xs font-bold uppercase tracking-wider', accentClass[accent])}>
        {title}
      </legend>
      <div className="flex flex-col gap-3">{children}</div>
      {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
    </fieldset>
  )
}

/** A read-only result block with a monospace body. */
export function ResultBlock({
  label,
  children,
  tone = 'neutral',
  className,
}: {
  label: string
  children: ReactNode
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
  className?: string
}) {
  const toneClass: Record<string, string> = {
    neutral: 'bg-card',
    yellow: 'bg-accent-yellow/40',
    blue: 'bg-accent-blue/40',
    coral: 'bg-accent-coral/40',
    mint: 'bg-accent-mint/40',
  }
  return (
    <div className={clsx('min-w-0 border-2 border-ink p-3', toneClass[tone], className)}>
      <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
        {label}
      </div>
      <div className="mt-1 whitespace-pre-wrap break-words text-sm">{children}</div>
    </div>
  )
}

/** A horizontal meter used for scores and budgets. */
export function Meter({
  value,
  max = 100,
  tone = 'yellow',
  label,
}: {
  value: number
  max?: number
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
  label: string
}) {
  const safeMax = max > 0 ? max : 1
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100))
  const toneClass: Record<string, string> = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <div
      className="h-3 w-full border-2 border-ink bg-paper"
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={clsx('h-full', toneClass[tone])} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** A plain inline badge. */
export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint' }) {
  const toneClass: Record<string, string> = {
    neutral: 'chip',
    yellow: 'chip chip-yellow',
    blue: 'chip chip-blue',
    coral: 'chip chip-coral',
    mint: 'chip chip-mint',
  }
  return <span className={toneClass[tone]}>{children}</span>
}

/**
 * A wrapper that announces result changes to screen readers.
 *
 * The panel body is already a flex column, so this keeps the same gap and
 * stacking as the unwrapped output.
 */
export function LiveRegion({ children }: { children: ReactNode }) {
  return (
    <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
      {children}
    </div>
  )
}
