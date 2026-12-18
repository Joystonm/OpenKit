import clsx from 'clsx'
import { useId } from 'react'
import type { ReactNode } from 'react'

/**
 * Small shared building blocks for the wave-two finance tools.
 *
 * These live inside `src/tools/extra/w2-finance/` so the group stays
 * self-contained — nothing outside the folder is touched.
 */

/** A labelled input. The label is always tied to the control via `htmlFor`. */
export function Field({
  label,
  value,
  onChange,
  type = 'text',
  hint,
  placeholder,
  min,
  max,
  step,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  hint?: string
  placeholder?: string
  min?: string
  max?: string
  step?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled dropdown. */
export function Select({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  hint?: string
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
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

/** A compact input for use inside a table row — the label is screen-reader only. */
export function InlineField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  placeholder?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="input px-2 py-1 text-[13px]"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/** A compact dropdown for use inside a table row — the label is screen-reader only. */
export function InlineSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select px-2 py-1 text-[13px]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** A result table that scrolls horizontally on small screens. */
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

/** A numbered list of working steps. */
export function Steps({ title, items }: { title?: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="min-w-0">
      {title && <h3 className="font-display text-sm font-bold">{title}</h3>}
      <ol className="mt-1 list-decimal space-y-1 pl-5 font-mono text-[13px] leading-relaxed">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ol>
    </div>
  )
}

/** A highlighted explanatory note. */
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

/** A horizontal bar used to show how a total is split up. */
export function Meter({ percent, tone = 'mint' }: { percent: number; tone?: 'mint' | 'coral' | 'yellow' | 'blue' }) {
  const tones: Record<string, string> = {
    mint: 'bg-accent-mint',
    coral: 'bg-accent-coral',
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
  }
  const width = Math.max(0, Math.min(100, percent))
  return (
    <div className="mt-0.5 h-3 w-full border-2 border-ink bg-paper">
      <div className={clsx('h-full', tones[tone])} style={{ width: `${width}%` }} />
    </div>
  )
}

/** Format a number with thousands separators and a fixed number of decimals. */
export function fmt(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Format a percentage given as a percentage value (e.g. 12.5 → "12.5%"). */
export function pct(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—'
  return `${fmt(value, decimals)}%`
}

/** Format a number of months as "3 yr 4 mo" style text. */
export function monthsToText(months: number): string {
  if (!Number.isFinite(months)) return '—'
  const whole = Math.max(0, Math.round(months))
  const years = Math.floor(whole / 12)
  const rest = whole % 12
  if (years === 0) return `${rest} mo`
  if (rest === 0) return `${years} yr`
  return `${years} yr ${rest} mo`
}

/** Build a CSV string from a header row and body rows, quoting as needed. */
export function toCsv(head: string[], rows: (string | number)[][]): string {
  const escape = (value: string | number) => {
    const text = String(value)
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return [head.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n')
}
