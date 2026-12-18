import clsx from 'clsx'
import { useId } from 'react'
import type { ReactNode } from 'react'

/**
 * Small form primitives shared by the wave-two education tools.
 *
 * They live inside `src/tools/extra/w2-education/` so the group stays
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
  min?: string | number
  max?: string | number
  step?: string | number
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
        onChange={(event) => onChange(event.target.value)}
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

/** A labelled textarea. */
export function TextAreaField({
  label,
  value,
  onChange,
  rows = 8,
  placeholder,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
  hint?: string
}) {
  const id = useId()
  return (
    <div className="min-w-0">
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

/** A result table that scrolls horizontally on small screens. */
export function DataTable({
  head,
  rows,
  align = [],
  caption,
}: {
  head: string[]
  rows: (string | number)[][]
  align?: ('left' | 'right')[]
  caption?: string
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="pb-1 text-left text-xs text-ink-600">{caption}</caption>}
        <thead>
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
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

/** A horizontal meter used for scores, budgets and coverage. */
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
