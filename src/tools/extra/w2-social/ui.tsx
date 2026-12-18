import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Small UI helpers shared by the wave-two social tools.
 *
 * They live inside this folder on purpose: the group must not reach into
 * another tool folder, so anything it needs it defines here.
 */

/** A labelled field with an optional character counter. */
export function Field({
  label,
  htmlFor,
  hint,
  count,
  max,
  warn,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  count?: number
  max?: number
  warn?: boolean
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
        {count !== undefined && (
          <span
            className={clsx(
              'font-display text-[11px] font-bold',
              warn ? 'text-[#a4262c]' : 'text-ink-400',
            )}
          >
            {count}
            {max !== undefined ? ` / ${max}` : ''}
            {warn ? ' · over' : ''}
          </span>
        )}
      </div>
      {children}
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
  mono = true,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
  mono?: boolean
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className={clsx('textarea', mono && 'font-mono text-[13px]')}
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

/** A labelled single-line text input. */
export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
}) {
  return (
    <div className="min-w-0">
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
  min,
  max,
  step = 1,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  min?: number
  max?: number
  step?: number
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className="input"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled `<select>`. */
export function SelectField<T extends string>({
  label,
  htmlFor,
  value,
  options,
  onChange,
  hint,
}: {
  label: string
  htmlFor: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  hint?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      <select
        id={htmlFor}
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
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

/**
 * A group of buttons that behave like a radio group.
 * Each option is a real button with `aria-pressed`.
 */
export function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
  hint,
  size = 'sm',
}: {
  legend: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  hint?: string
  size?: 'sm' | 'md'
}) {
  return (
    <div className="min-w-0">
      <span className="label">{legend}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={legend}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={clsx(
              'btn',
              size === 'sm' ? 'btn-sm' : 'btn-md',
              value === option.value ? 'btn-dark' : 'btn-default',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled range input — used for the brand voice sliders. */
export function SliderField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  hint,
  display,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  hint?: string
  display?: string
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <span className="font-display text-[11px] font-bold">{display ?? value}</span>
      </div>
      <input
        id={id}
        type="range"
        className="w-full accent-[#171717]"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A small heading used to break a panel into readable sections. */
export function SubHead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h3
      className={clsx(
        'font-display text-xs font-bold uppercase tracking-widest text-ink-600',
        className,
      )}
    >
      {children}
    </h3>
  )
}

/** A label/value row used by the analyser-style outputs. */
export function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string
  value: ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-ink-100 py-1.5 last:border-b-0">
      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-400">
        {label}
      </span>
      <span className={clsx('min-w-0 flex-1 break-words text-sm', mono && 'font-mono text-[13px]')}>
        {value}
      </span>
    </div>
  )
}

/** A plain inline badge. */
export function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
}) {
  const toneClass: Record<string, string> = {
    neutral: 'chip',
    yellow: 'chip chip-yellow',
    blue: 'chip chip-blue',
    coral: 'chip chip-coral',
    mint: 'chip chip-mint',
  }
  return <span className={toneClass[tone]}>{children}</span>
}

/** A row that flags a problem, never colour alone. */
export function ProblemRow({
  tone,
  children,
}: {
  tone: 'warn' | 'error' | 'ok' | 'info'
  children: ReactNode
}) {
  const prefix =
    tone === 'ok' ? 'OK' : tone === 'error' ? 'ERROR' : tone === 'info' ? 'INFO' : 'WARN'
  return (
    <li className="flex items-start gap-2 text-sm">
      <span
        className={clsx(
          'shrink-0 font-display text-[11px] font-bold uppercase tracking-wide',
          tone === 'ok'
            ? 'text-ink-600'
            : tone === 'error'
              ? 'text-[#a4262c]'
              : tone === 'info'
                ? 'text-ink-600'
                : 'text-[#8a5a00]',
        )}
      >
        {prefix}
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  )
}

/** A list of problems / notes. */
export function ProblemList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-1.5">{children}</ul>
}

/**
 * A notice that explains where the wording came from.
 *
 * Several of these tools assemble copy from templates rather than writing
 * original content, and the UI has to say so plainly.
 */
export function TemplateNotice({ children }: { children: ReactNode }) {
  return (
    <p className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs text-ink-700">
      {children}
    </p>
  )
}

/** A horizontal meter used for scores and limits. */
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
