import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Small building blocks shared by the wave-two SEO tools.
 *
 * They follow the house style: two-pixel borders, offset shadows, the four
 * accent colours, and text labels so colour is never the only signal.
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

/** The tone of a result line. */
export type Tone = 'ok' | 'warn' | 'error' | 'info'

const TONE_CLASS: Record<Tone, string> = {
  ok: 'bg-accent-mint',
  warn: 'bg-accent-yellow',
  error: 'bg-accent-coral/40',
  info: 'bg-accent-blue/40',
}

const TONE_WORD: Record<Tone, string> = {
  ok: 'OK',
  warn: 'Check',
  error: 'Problem',
  info: 'Note',
}

/** The level a check came back with. */
export type CheckLevel = 'pass' | 'warn' | 'error'

/** Map a check level onto the tone used to colour the result. */
export function levelTone(level: CheckLevel): Tone {
  if (level === 'pass') return 'ok'
  return level
}

/** A coloured badge that always carries a word, never colour alone. */
export function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center border-2 border-ink px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide',
        TONE_CLASS[tone],
      )}
    >
      {TONE_WORD[tone]} — {children}
    </span>
  )
}

/** A row that reports one finding. */
export function FindingRow({
  tone,
  title,
  children,
}: {
  tone: Tone
  title: string
  children?: ReactNode
}) {
  return (
    <li className="flex items-start gap-2 border-b border-ink-100 py-2 last:border-b-0">
      <ToneBadge tone={tone}>{title}</ToneBadge>
      {children && <span className="min-w-0 flex-1 break-words text-sm">{children}</span>}
    </li>
  )
}

/** A note that a number is this tool's own estimate rather than a measurement. */
export function EstimateNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-2 border-dashed border-ink-200 bg-card px-3 py-2 text-[11px] leading-relaxed text-ink-600">
      {children}
    </p>
  )
}

/** A simple horizontal meter used for scores. */
export function ScoreMeter({
  label,
  value,
  max = 100,
  tone = 'yellow',
}: {
  label: string
  value: number
  max?: number
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
}) {
  const percent = Math.max(0, Math.min(100, (value / max) * 100))
  const fill = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
  }[tone]

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
          {label}
        </span>
        <span className="font-display text-sm font-bold">{value}</span>
      </div>
      <div
        className="mt-1 h-3 w-full border-2 border-ink bg-card"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div className={clsx('h-full', fill)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

/** A bordered block of preformatted output. */
export function CodeBlock({ children, className }: { children: string; className?: string }) {
  return (
    <pre
      className={clsx(
        'output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words text-[12px]',
        className,
      )}
    >
      {children}
    </pre>
  )
}

/** A table that scrolls inside its own box so the page never overflows. */
export function ScrollTable({ children }: { children: ReactNode }) {
  return (
    <div className="w-full overflow-x-auto border-2 border-ink">
      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  )
}
