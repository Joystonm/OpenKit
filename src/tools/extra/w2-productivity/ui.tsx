import clsx from 'clsx'
import { useId } from 'react'
import type { ReactNode } from 'react'

/**
 * Small form primitives shared by the wave-two productivity tools.
 *
 * The house components (`ToolInput`, `ToolTextArea`) cover most needs, but
 * several of these tools need number fields, selects and inline table rows,
 * so they are implemented locally rather than editing shared components.
 */

/** A labelled text input. */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = 'text',
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  type?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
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
  const id = useId()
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
  label,
  value,
  onChange,
  rows = 5,
  placeholder,
  hint,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
  className?: string
}) {
  const id = useId()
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
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  hint?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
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

/** An explanatory note. */
export function Note({
  children,
  tone = 'blue',
}: {
  children: ReactNode
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
}) {
  const tones: Record<string, string> = {
    yellow: 'bg-accent-yellow/30',
    blue: 'bg-accent-blue/30',
    coral: 'bg-accent-coral/30',
    mint: 'bg-accent-mint/30',
  }
  return (
    <p className={clsx('border-2 border-ink px-3 py-2 text-[13px] leading-relaxed', tones[tone])}>
      {children}
    </p>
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
  const percent = Math.max(0, Math.min(100, (value / safeMax) * 100))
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
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={clsx('h-full', toneClass[tone])} style={{ width: `${percent}%` }} />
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

/** A table that scrolls sideways on a narrow screen. */
export function DataTable({
  head,
  rows,
  align = [],
}: {
  head: string[]
  rows: (string | number)[][]
  align?: ('left' | 'right')[]
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={head.length}
                className="border-2 border-ink bg-card px-2 py-2 font-mono text-[13px] text-ink-400"
              >
                No rows.
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={index} className={index % 2 === 1 ? 'bg-paper' : 'bg-card'}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    className={clsx(
                      'border-2 border-ink px-2 py-1.5 font-mono text-[13px]',
                      align[cellIndex] === 'right' ? 'text-right' : 'text-left',
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

/** A short list of plain text lines. */
export function BulletList({
  items,
  tone = 'neutral',
  emptyMessage = 'Nothing here yet.',
}: {
  items: string[]
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
  emptyMessage?: string
}) {
  const toneClass: Record<string, string> = {
    neutral: 'bg-card',
    yellow: 'bg-accent-yellow/30',
    blue: 'bg-accent-blue/30',
    coral: 'bg-accent-coral/30',
    mint: 'bg-accent-mint/30',
  }
  if (items.length === 0) {
    return <p className="hint">{emptyMessage}</p>
  }
  return (
    <ul
      className={clsx(
        'min-w-0 border-2 border-ink px-3 py-2 text-[13px] leading-relaxed',
        toneClass[tone],
      )}
    >
      {items.map((item, index) => (
        <li key={index} className="break-words">
          {item}
        </li>
      ))}
    </ul>
  )
}
