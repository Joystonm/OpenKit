import clsx from 'clsx'
import type { ReactNode } from 'react'

/** A labelled block with an optional hint underneath. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A group of radio cards — one choice only. */
export function RadioCards<T extends string>({
  label,
  group,
  value,
  onChange,
  options,
  columns = 2,
}: {
  label: string
  group: string
  value: T
  onChange: (value: T) => void
  options: { id: T; label: string; hint?: string }[]
  columns?: 1 | 2 | 3
}) {
  return (
    <div className="min-w-0">
      <span className="label" id={`${group}-label`}>
        {label}
      </span>
      <div
        className={clsx(
          'grid gap-1',
          columns === 1 && 'grid-cols-1',
          columns === 2 && 'grid-cols-1 sm:grid-cols-2',
          columns === 3 && 'grid-cols-1 sm:grid-cols-3',
        )}
        role="radiogroup"
        aria-labelledby={`${group}-label`}
      >
        {options.map((option) => {
          const active = option.id === value
          return (
            <label
              key={option.id}
              className={clsx(
                'flex cursor-pointer items-start gap-2 border-2 border-ink px-3 py-2 text-sm',
                active ? 'bg-accent-yellow' : 'bg-card hover:bg-accent-yellow/40',
              )}
            >
              <input
                type="radio"
                name={group}
                value={option.id}
                checked={active}
                onChange={() => onChange(option.id)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#171717]"
              />
              <span className="min-w-0">
                <span className="block font-display font-bold">{option.label}</span>
                {option.hint && <span className="mt-0.5 block text-xs text-ink-600">{option.hint}</span>}
              </span>
            </label>
          )
        })}
      </div>
    </div>
  )
}

/** A group of toggle chips — any number can be active. */
export function ToggleChips<T extends string>({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: { id: T; label: string }[]
  selected: T[]
  onToggle: (id: T) => void
}) {
  return (
    <div className="min-w-0">
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => {
          const active = selected.includes(option.id)
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option.id)}
              className={clsx(
                'border-2 border-ink px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wide',
                active ? 'bg-accent-mint' : 'bg-card hover:bg-accent-yellow/50',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** A scrollable data table. */
export function DataTable({
  head,
  children,
  className,
  label,
}: {
  head: string[]
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <div className={clsx('overflow-x-auto border-2 border-ink bg-card', className)}>
      <table className="w-full border-collapse text-left text-sm">
        {label && <caption className="sr-only">{label}</caption>}
        <thead>
          <tr className="bg-accent-blue">
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="whitespace-nowrap border-b-2 border-ink px-2.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** A table cell with monospaced content. */
export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[12px]">{children}</span>
}

/** A horizontal bar showing a percentage share. */
export function ShareBar({
  percent,
  label,
  tone = 'yellow',
}: {
  percent: number
  label?: string
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  const tones: Record<string, string> = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-3 w-full min-w-[60px] border-2 border-ink bg-card"
        role="img"
        aria-label={label ?? `${clamped.toFixed(1)} percent`}
      >
        <div className={clsx('h-full', tones[tone])} style={{ width: `${clamped}%` }} />
      </div>
      <span className="w-16 shrink-0 text-right font-mono text-[11px]">
        {clamped.toFixed(1)}%
      </span>
    </div>
  )
}

/** A short summary line for a loaded file. */
export function FileSummary({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="border-2 border-ink bg-card px-3 py-2">
      <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
        Selected file
      </p>
      <p className="mt-1 break-all font-mono text-[12px]">{name}</p>
      <p className="text-[11px] text-ink-600">{detail}</p>
    </div>
  )
}

/** A simple list of key/value rows used for manifests and previews. */
export function KeyValueList({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y-2 divide-ink-200 border-2 border-ink bg-card">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-wrap items-baseline gap-2 px-3 py-1.5">
          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
            {row.label}
          </dt>
          <dd className="min-w-0 flex-1 break-words font-mono text-[12px]">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
