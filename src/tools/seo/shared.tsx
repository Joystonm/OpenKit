import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Small helpers shared by the SEO tools.
 *
 * Nothing here touches the network — every value is computed in the browser.
 */

/** Escape text so it is safe inside HTML character data or a double-quoted attribute. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Escape text so it is safe inside XML character data. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Returns an error message when the value is not a usable absolute http(s) URL.
 * An empty value is allowed (the caller decides whether it is required).
 */
export function urlError(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'Only http:// and https:// URLs are supported.'
    }
    return null
  } catch {
    return 'That is not a valid absolute URL — it must start with http:// or https://.'
  }
}

/** Truncate on a word boundary, appending a single ellipsis character. */
export function truncate(text: string, limit: number): string {
  const clean = text.trim()
  if (clean.length <= limit) return clean
  const slice = clean.slice(0, Math.max(1, limit))
  const lastSpace = slice.lastIndexOf(' ')
  const head = lastSpace > limit * 0.6 ? slice.slice(0, lastSpace) : slice
  return `${head.trimEnd()}…`
}

/**
 * A labelled field with an optional character counter.
 * The counter states "over" in words so colour is never the only signal.
 */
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

/** A labelled checkbox with an optional explanation underneath. */
export function Toggle({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#171717]"
      />
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="cursor-pointer font-display text-[11px] font-bold uppercase tracking-wide"
        >
          {label}
        </label>
        {hint && <p className="hint">{hint}</p>}
      </div>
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

/** A row that flags a problem with an icon plus words, never colour alone. */
export function ProblemRow({
  tone,
  children,
}: {
  tone: 'warn' | 'error' | 'ok'
  children: ReactNode
}) {
  const prefix = tone === 'ok' ? 'OK —' : tone === 'error' ? 'ERROR —' : 'WARN —'
  return (
    <li className="flex items-start gap-2 text-sm">
      <span
        className={clsx(
          'shrink-0 font-display text-[11px] font-bold uppercase tracking-wide',
          tone === 'ok'
            ? 'text-ink-600'
            : tone === 'error'
              ? 'text-[#a4262c]'
              : 'text-[#8a5a00]',
        )}
      >
        {prefix}
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  )
}
