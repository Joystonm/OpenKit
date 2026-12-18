import clsx from 'clsx'
import type { ReactNode } from 'react'

/**
 * Small shared controls used by the wave-two design tools.
 *
 * They exist so every tool in this folder labels its inputs the same way and
 * keeps a consistent, mobile-friendly layout.
 */

/** A row of mutually exclusive options rendered as chips. */
export function SegmentedControl<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            htmlFor={`${id}-${option.value}`}
            className={clsx('chip cursor-pointer', value === option.value && 'chip-ink')}
          >
            <input
              id={`${id}-${option.value}`}
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A labelled checkbox that sits inline with other controls. */
export function CheckField({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-ink"
      />
      {label}
    </label>
  )
}

/** A labelled number input with an optional width and bounds. */
export function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  widthClass = 'w-32',
  hint,
}: {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  widthClass?: string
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
        className={clsx('input font-mono', widthClass)}
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value)
          onChange(Number.isFinite(next) ? next : 0)
        }}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/** A labelled `<select>`. */
export function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  hint,
}: {
  id: string
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  hint?: string
}) {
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

/** A labelled single-line text input. */
export function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  widthClass = 'w-40',
  mono = false,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  widthClass?: string
  mono?: boolean
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        className={clsx('input', mono && 'font-mono', widthClass)}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
      />
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  )
}

/**
 * A colour input that always shows the hex value as text next to the swatch,
 * so colour is never the only signal.
 */
export function ColorField({
  id,
  label,
  value,
  onChange,
  hint,
  widthClass = 'w-32',
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  widthClass?: string
}) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-12 shrink-0 cursor-pointer border-2 border-ink bg-card p-0"
          aria-label={`${label} colour picker`}
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={clsx('input font-mono', widthClass)}
          aria-label={`${label} hex value`}
          spellCheck={false}
        />
      </div>
      {hint && <p className="hint mt-1">{hint}</p>}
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

/** A simple definition list used for spec tables. */
export function SpecList({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="flex min-w-0 flex-col gap-0 border-2 border-ink bg-card">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={clsx(
            'flex flex-wrap items-baseline justify-between gap-2 px-3 py-2',
            index > 0 && 'border-t-2 border-ink-200',
          )}
        >
          <dt className="text-sm text-ink-600">{item.label}</dt>
          <dd className="font-mono text-sm font-bold text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A colour swatch that always carries its hex value as a text label. */
export function Swatch({
  hex,
  label,
  caption,
  className,
}: {
  hex: string
  label: string
  caption?: string
  className?: string
}) {
  return (
    <figure
      className={clsx(
        'flex min-w-0 flex-col gap-1 border-2 border-ink bg-card p-2',
        className,
      )}
    >
      <div
        className="h-14 w-full border-2 border-ink"
        style={{ backgroundColor: hex }}
        role="img"
        aria-label={`${label} swatch, ${hex}`}
      />
      <figcaption className="flex min-w-0 flex-col">
        <span className="truncate text-xs font-bold text-ink">{label}</span>
        <span className="font-mono text-[11px] text-ink-600">{hex}</span>
        {caption && <span className="text-[11px] text-ink-400">{caption}</span>}
      </figcaption>
    </figure>
  )
}
