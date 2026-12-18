import clsx from 'clsx'
import { useId } from 'react'
import type { ReactNode } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'

/**
 * Shared building blocks for the wave-two converter tools.
 *
 * They live inside `src/tools/extra/w2-converters/` so the group stays
 * self-contained — nothing outside the folder is touched.
 */

/** A labelled input. The label is always tied to the control with `htmlFor`. */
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
  inputMode,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  hint?: ReactNode
  placeholder?: string
  min?: string
  max?: string
  step?: string
  inputMode?: 'text' | 'decimal' | 'numeric'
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
        className="input font-mono"
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        inputMode={inputMode}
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
  hint?: ReactNode
}) {
  const id = useId()
  return (
    <div className="min-w-0">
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

/** A result table that scrolls horizontally on narrow screens. */
export function ResultTable({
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

/** A wrapper that announces result changes to screen readers. */
export function LiveRegion({ children }: { children: ReactNode }) {
  return (
    <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
      {children}
    </div>
  )
}

/** One unit offered in a converter. */
export interface UnitDescriptor {
  id: string
  label: string
  symbol: string
  hint?: string
}

/**
 * The standard two-unit converter layout.
 *
 * Every tool that converts one quantity into another uses this component:
 * a value, a "from" unit, a swap button, a "to" unit and a table of the
 * value in every unit.
 */
export function UnitConverterView({
  units,
  value,
  fromId,
  toId,
  onValueChange,
  onFromChange,
  onToChange,
  onReset,
  convert,
  format,
  extraInput,
  extraOutput,
  note,
  inputTitle = 'Value',
  outputTitle = 'Result',
  valueLabel = 'Value',
  placeholder = '1',
}: {
  units: UnitDescriptor[]
  value: string
  fromId: string
  toId: string
  onValueChange: (value: string) => void
  onFromChange: (id: string) => void
  onToChange: (id: string) => void
  onReset: () => void
  convert: (value: number, fromId: string, toId: string) => number
  format: (value: number) => string
  extraInput?: ReactNode
  extraOutput?: ReactNode
  note?: ReactNode
  inputTitle?: string
  outputTitle?: string
  valueLabel?: string
  placeholder?: string
}) {
  const parsed = Number.parseFloat(value.trim())
  const valid = value.trim() !== '' && Number.isFinite(parsed)
  const fromUnit = units.find((unit) => unit.id === fromId)
  const toUnit = units.find((unit) => unit.id === toId)
  const result = valid ? convert(parsed, fromId, toId) : Number.NaN

  const swap = () => {
    onFromChange(toId)
    onToChange(fromId)
  }

  const copyText = valid
    ? `${parsed} ${fromUnit?.symbol ?? ''} = ${format(result)} ${toUnit?.symbol ?? ''}`
    : ''

  return (
    <ToolShell
      inputTitle={inputTitle}
      outputTitle={outputTitle}
      input={
        <div className="flex flex-col gap-3">
          <Field
            label={valueLabel}
            value={value}
            onChange={onValueChange}
            type="number"
            step="any"
            inputMode="decimal"
            placeholder={placeholder}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <Select
              label="From"
              value={fromId}
              onChange={onFromChange}
              options={units.map((unit) => ({ value: unit.id, label: unit.label }))}
            />
            <Button variant="secondary" onClick={swap} aria-label="Swap the from and to units">
              Swap
            </Button>
            <Select
              label="To"
              value={toId}
              onChange={onToChange}
              options={units.map((unit) => ({ value: unit.id, label: unit.label }))}
            />
          </div>

          {extraInput}

          <Button variant="ghost" onClick={onReset}>
            Reset
          </Button>
        </div>
      }
      output={
        <LiveRegion>
          {!valid ? (
            <ErrorState
              title="Enter a value"
              message="Type a number to convert it."
              onRetry={() => onValueChange('1')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Result"
                  tone="yellow"
                  value={`${format(result)} ${toUnit?.symbol ?? ''}`}
                  hint={`${fromUnit?.label ?? ''} → ${toUnit?.label ?? ''}`}
                />
                <StatBox
                  label="Input"
                  tone="blue"
                  value={`${parsed} ${fromUnit?.symbol ?? ''}`}
                  hint={fromUnit?.hint ?? undefined}
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={copyText} label="Copy result" size="sm" />
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Same value in every unit
                </h3>
                <ResultTable
                  head={['Unit', 'Value']}
                  rows={units.map((unit) => [unit.symbol, format(convert(parsed, fromId, unit.id))])}
                  align={['left', 'right']}
                />
              </div>

              {extraOutput}
              {note}
            </>
          )}
        </LiveRegion>
      }
    />
  )
}
