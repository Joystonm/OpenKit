/**
 * Shared UI primitives and number helpers for the Math category.
 *
 * Nothing in here is a tool implementation — it is a small library of
 * labelled form controls, "show the working" blocks and parsing helpers that
 * every Math tool reuses. There is deliberately no default export, so it can
 * never be mistaken for a registry target.
 */
import { useId } from 'react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { ToolShell } from '@/components/tools/ToolShell'
import { ErrorState } from '@/components/ui/EmptyState'

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

export type InputMode =
  | 'none'
  | 'text'
  | 'decimal'
  | 'numeric'
  | 'tel'
  | 'search'
  | 'email'
  | 'url'

export interface FieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  className?: string
  type?: string
  inputMode?: InputMode
  autoFocus?: boolean
}

/** A labelled single-line text input with a real `htmlFor`/`id` pairing. */
export function Field({
  label,
  value,
  onChange,
  placeholder,
  hint,
  className,
  type = 'text',
  inputMode,
  autoFocus,
}: FieldProps) {
  const id = useId()
  return (
    <div className={clsx('min-w-0', className)}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        className="input"
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled multi-line input. */
export function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  className,
  rows = 6,
}: Omit<FieldProps, 'type' | 'inputMode' | 'autoFocus'> & { rows?: number }) {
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
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled multi-line input pre-filled with a comma separated number list. */
export function ListField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  className,
  rows = 4,
}: Omit<FieldProps, 'type' | 'inputMode' | 'autoFocus'> & { rows?: number }) {
  return (
    <TextAreaField
      label={label}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      hint={hint}
      className={className}
      rows={rows}
    />
  )
}

export interface SelectOption {
  value: string
  label: string
}

/** A labelled dropdown. */
export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  className,
}: Omit<FieldProps, 'placeholder' | 'type' | 'inputMode' | 'autoFocus'> & {
  options: SelectOption[]
}) {
  const id = useId()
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

/** A radio "segment" picker — used for sample vs population, degree vs radian, etc. */
export function Segmented({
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
  options: SelectOption[]
  hint?: string
  className?: string
}) {
  const name = useId()
  return (
    <fieldset className={clsx('min-w-0', className)}>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={clsx(
              'chip cursor-pointer',
              value === option.value ? 'chip-yellow' : 'bg-card',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mr-1 h-3 w-3 accent-ink"
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
    </fieldset>
  )
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/**
 * The shared frame every Math tool renders into. It swaps in an
 * `ErrorState` whenever the current input cannot be parsed, so a tool never
 * shows a raw exception.
 */
export function MathShell({
  input,
  output,
  error,
  settings,
  inputTitle = 'Input',
  outputTitle = 'Result',
  inputAccent = 'yellow',
  outputAccent = 'mint',
}: {
  input: ReactNode
  output: ReactNode
  error?: string | null
  settings?: ReactNode
  inputTitle?: string
  outputTitle?: string
  inputAccent?: 'yellow' | 'blue' | 'coral' | 'mint' | 'none'
  outputAccent?: 'yellow' | 'blue' | 'coral' | 'mint' | 'none'
}) {
  return (
    <ToolShell
      inputTitle={inputTitle}
      outputTitle={outputTitle}
      inputAccent={inputAccent}
      outputAccent={outputAccent}
      settings={settings}
      input={input}
      output={error ? <ErrorState title="Check the input" message={error} /> : output}
    />
  )
}

/** A numbered list of derivation steps. */
export function Working({
  steps,
  title = 'Working',
  className,
}: {
  steps: string[]
  title?: string
  className?: string
}) {
  if (steps.length === 0) return null
  return (
    <div className={clsx('border-2 border-ink bg-card p-3', className)}>
      <h3 className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
        {title}
      </h3>
      <ol className="mt-2 flex flex-col gap-1.5">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-2 text-[13px] leading-relaxed">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 border-ink bg-accent-yellow font-display text-[11px] font-bold">
              {index + 1}
            </span>
            <span className="whitespace-pre-wrap break-words font-mono text-ink">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** A short highlighted note (formula reminders, caveats, verdicts). */
export function Note({
  children,
  tone = 'yellow',
  className,
}: {
  children: ReactNode
  tone?: 'yellow' | 'blue' | 'coral' | 'mint' | 'plain'
  className?: string
}) {
  const tones: Record<string, string> = {
    yellow: 'bg-accent-yellow',
    blue: 'bg-accent-blue',
    coral: 'bg-accent-coral',
    mint: 'bg-accent-mint',
    plain: 'bg-card',
  }
  return (
    <div className={clsx('border-2 border-ink px-3 py-2 text-sm', tones[tone], className)}>
      {children}
    </div>
  )
}

/** A horizontally scrollable data table — safe on narrow screens. */
export function DataTable({
  head,
  rows,
  caption,
}: {
  head: string[]
  rows: ReactNode[][]
  caption?: string
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[280px] border-collapse text-sm">
        {caption && <caption className="pb-1 text-left text-xs text-ink-400">{caption}</caption>}
        <thead>
          <tr className="border-b-2 border-ink text-left">
            {head.map((cell) => (
              <th
                key={cell}
                className="whitespace-nowrap py-1.5 pr-3 font-display text-xs uppercase tracking-wide"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-ink-200">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="py-1 pr-3 align-top break-words font-mono">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Renders a matrix as a bracketed grid. */
export function MatrixView({
  matrix,
  className,
}: {
  matrix: (number | string)[][]
  className?: string
}) {
  return (
    <div className={clsx('overflow-x-auto', className)}>
      <div className="inline-flex items-stretch gap-1 font-mono text-[13px]">
        <span className="self-stretch py-0.5 text-ink-400">[</span>
        <div className="flex flex-col gap-1">
          {matrix.map((row, rowIndex) => (
            <div key={rowIndex} className="flex gap-3">
              {row.map((cell, cellIndex) => (
                <span key={cellIndex} className="min-w-[3ch] text-right">
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
        <span className="self-stretch py-0.5 text-ink-400">]</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Parsing helpers                                                     */
/* ------------------------------------------------------------------ */

/** Split a free-form list into tokens on commas, semicolons or whitespace. */
export function splitTokens(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
}

/**
 * Parse a list of numbers. Returns the values that parsed plus the tokens
 * that did not, so the UI can name the offending entry.
 */
export function parseNumberList(text: string): { values: number[]; invalid: string[] } {
  const values: number[] = []
  const invalid: string[] = []
  for (const token of splitTokens(text)) {
    const value = Number(token)
    if (Number.isFinite(value)) values.push(value)
    else invalid.push(token)
  }
  return { values, invalid }
}

/** Parse a strict integer (no decimals, no exponents). */
export function parseIntegerString(text: string): number | null {
  const trimmed = text.trim()
  if (!/^[+-]?\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isSafeInteger(value) ? value : null
}

/**
 * Parse an arbitrary-length integer into a BigInt, or null if it is not an
 * integer. Proper thousands separators are allowed, so "1,000,000,007" works.
 */
export function parseBigIntString(text: string): bigint | null {
  const trimmed = text.trim()
  const plain = trimmed.replace(/,/g, '')
  if (!/^[+-]?\d+$/.test(plain)) return null
  // Commas are only accepted in well-formed thousands groups, so "1,00" is
  // still rejected rather than being read as 100.
  if (trimmed.includes(',') && !/^[+-]?\d{1,3}(,\d{3})+$/.test(trimmed)) return null
  try {
    return BigInt(plain)
  } catch {
    return null
  }
}

/** Parse a decimal number written as text (no thousands separators). */
export function parseDecimalString(text: string): number | null {
  const trimmed = text.trim()
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

/* ------------------------------------------------------------------ */
/* Integer maths                                                       */
/* ------------------------------------------------------------------ */

/** Greatest common divisor of two BigInts (always non-negative). */
export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y !== 0n) {
    const next = x % y
    x = y
    y = next
  }
  return x
}

/** Least common multiple of two BigInts. */
export function lcmBigInt(a: bigint, b: bigint): bigint {
  const gcd = gcdBigInt(a, b)
  if (gcd === 0n) return 0n
  const first = a < 0n ? -a : a
  const second = b < 0n ? -b : b
  return (first / gcd) * second
}

/** The Euclidean algorithm, rendered step by step. */
export function euclidSteps(a: bigint, b: bigint): string[] {
  const steps: string[] = []
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  steps.push(`Start with a = ${x}, b = ${y}`)
  let round = 1
  while (y !== 0n) {
    const quotient = x / y
    const remainder = x % y
    steps.push(`Round ${round}: ${x} = ${quotient} × ${y} + ${remainder}`)
    x = y
    y = remainder
    round += 1
  }
  steps.push(`The last non-zero remainder is ${x}, so GCD = ${x}.`)
  return steps
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

/** Format a number for display, trimming trailing zeros from the decimals. */
export function fmt(value: number, decimals = 6): string {
  if (Number.isNaN(value)) return 'NaN'
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞'
  if (Number.isInteger(value)) return String(value)
  let text = value.toFixed(decimals)
  if (text.includes('.')) {
    text = text.replace(/0+$/, '').replace(/\.$/, '')
  }
  return text
}

/** Format a number with a fixed number of decimals (always shows them). */
export function fmtFixed(value: number, decimals = 2): string {
  if (Number.isNaN(value)) return 'NaN'
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞'
  return value.toFixed(decimals)
}

/** Group the digits of an integer string with thin separators. */
export function groupDigits(digits: string): string {
  const negative = digits.startsWith('-')
  const body = negative ? digits.slice(1) : digits
  const grouped = body.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return negative ? `-${grouped}` : grouped
}

/** Render a BigInt with digit grouping. */
export function fmtBig(value: bigint): string {
  return groupDigits(value.toString())
}

/** Number of decimal digits in a BigInt. */
export function digitCount(value: bigint): number {
  return value.toString().replace('-', '').length
}
