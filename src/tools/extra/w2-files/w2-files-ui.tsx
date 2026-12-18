/**
 * Small presentational helpers shared by the w2-files tools.
 *
 * They live inside this folder on purpose — the shared component library is
 * off-limits for this batch.
 */

import type { ReactNode } from 'react'
import clsx from 'clsx'

/** A labelled form field with an optional hint. */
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

/** A simple table with a header row. */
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
    <div className={clsx('min-w-0 overflow-x-auto', className)}>
      <table className="w-full border-collapse text-left text-[13px]">
        {label && <caption className="sr-only">{label}</caption>}
        <thead>
          <tr className="border-b-2 border-ink">
            {head.map((column) => (
              <th
                key={column}
                scope="col"
                className="whitespace-nowrap px-2 py-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-ink-600"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** Monospaced text for codes, paths and identifiers. */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx('font-mono text-[12px]', className)}>{children}</span>
}

/** A row of key/value pairs. */
export function KeyValueList({
  rows,
  className,
}: {
  rows: { label: string; value: ReactNode }[]
  className?: string
}) {
  return (
    <dl className={clsx('grid gap-1.5', className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex flex-wrap items-baseline gap-2">
          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
            {row.label}
          </dt>
          <dd className="min-w-0 flex-1 break-words text-sm">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A small coloured pill used to mark a match, a warning or a category. */
export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-card',
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <span
      className={clsx(
        'inline-block whitespace-nowrap border-2 border-ink px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** A horizontal bar showing a percentage, used for storage usage. */
export function UsageBar({
  percent,
  tone = 'yellow',
  label,
}: {
  percent: number
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  const fills: Record<string, string> = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }
  return (
    <div
      className="h-3 w-full border-2 border-ink bg-card"
      role="img"
      aria-label={label ?? `${Math.round(clamped)} percent used`}
    >
      <div className={clsx('h-full', fills[tone])} style={{ width: `${clamped}%` }} />
    </div>
  )
}

/** A plain list of rows with a bordered container. */
export function ListBox({
  children,
  className,
  empty,
}: {
  children: ReactNode
  className?: string
  empty?: string
}) {
  const isEmpty = Array.isArray(children) ? children.length === 0 : !children

  if (isEmpty && empty) {
    return (
      <div className="border-2 border-dashed border-ink-200 bg-card px-3 py-6 text-center text-sm text-ink-400">
        {empty}
      </div>
    )
  }

  return (
    <div className={clsx('max-h-[420px] overflow-auto border-2 border-ink bg-card', className)}>
      {children}
    </div>
  )
}
