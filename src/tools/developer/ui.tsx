import { RotateCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'

/**
 * Small shared building blocks used by the developer tool components.
 * They exist so that every tool in this category looks and behaves the same.
 */

/** A button that clears the tool's input. */
export function ResetButton({
  onClick,
  label = 'Reset',
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <Button
      variant="default"
      onClick={onClick}
      icon={<RotateCcw className="h-4 w-4" aria-hidden />}
    >
      {label}
    </Button>
  )
}

/** An inline error message for invalid input. */
export function ToolError({ message, title = 'Check the input' }: { message: string; title?: string }) {
  return <ErrorState title={title} message={message} />
}

/** A labelled `<select>` — the shared frame has no select control. */
export function ToolSelect({
  label,
  value,
  onChange,
  options,
  id,
  hint,
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  id?: string
  hint?: string
}) {
  return (
    <div className="min-w-0">
      {label && (
        <label className="label" htmlFor={id}>
          {label}
        </label>
      )}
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

/** A labelled checkbox, used for flags and algorithm pickers. */
export function ToolCheckbox({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
      <input
        type="checkbox"
        className="h-4 w-4 accent-ink"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {hint && <span className="ml-1 text-xs text-ink-400">({hint})</span>}
      </span>
    </label>
  )
}

/** A row of small toggle buttons used for tab-like choices. */
export function ChipRow({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: string; label: string }>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={
            option.value === value
              ? 'chip chip-ink'
              : 'chip border-ink bg-card text-ink hover:bg-accent-yellow'
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** A titled block used to group related controls. */
export function ControlGroup({
  title,
  children,
  className,
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      {title && <p className="label">{title}</p>}
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  )
}

/** A prominent, coloured notice used for the honesty disclaimers. */
export function Notice({
  tone = 'yellow',
  children,
}: {
  tone?: 'yellow' | 'blue' | 'coral' | 'mint'
  children: ReactNode
}) {
  const tones: Record<string, string> = {
    yellow: 'bg-accent-yellow/40',
    blue: 'bg-accent-blue/30',
    coral: 'bg-accent-coral/25',
    mint: 'bg-accent-mint/30',
  }
  return (
    <div className={`border-2 border-ink px-3 py-2 text-[13px] leading-relaxed ${tones[tone]}`}>
      {children}
    </div>
  )
}
