import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { TextField } from './ui'

interface Remaining {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
  passed: boolean
}

function defaultTarget(): string {
  const d = new Date()
  d.setDate(d.getDate() + 30)
  d.setHours(12, 0, 0, 0)
  return toLocalInputValue(d)
}

/** Format a Date as `YYYY-MM-DDTHH:mm` in local time. */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** Convert a `datetime-local` value into a local Date (not UTC). */
function parseLocal(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/)
  if (!match) return null
  const [, y, mo, d, h, mi, s] = match
  const date = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h ?? '0'),
    Number(mi ?? '0'),
    Number(s ?? '0'),
  )
  return Number.isNaN(date.getTime()) ? null : date
}

function computeRemaining(target: Date, now: number): Remaining {
  const diff = target.getTime() - now
  const abs = Math.abs(diff)
  const days = Math.floor(abs / 86_400_000)
  const hours = Math.floor((abs % 86_400_000) / 3_600_000)
  const minutes = Math.floor((abs % 3_600_000) / 60_000)
  const seconds = Math.floor((abs % 60_000) / 1000)
  return { totalMs: diff, days, hours, minutes, seconds, passed: diff < 0 }
}

/**
 * Count the days, hours, minutes and seconds down to a date and time you
 * choose. Updates live every second.
 */
export default function CountdownToDateTool(_props: ToolComponentProps) {
  const [targetInput, setTargetInput] = useState(defaultTarget)
  const [committed, setCommitted] = useState(defaultTarget)
  const [now, setNow] = useState(() => Date.now())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const target = useMemo(() => parseLocal(committed), [committed])

  const remaining = useMemo(
    () => (target ? computeRemaining(target, now) : null),
    [target, now],
  )

  const apply = () => {
    const parsed = parseLocal(targetInput)
    if (!parsed) {
      setError('Enter a valid date and time, for example 2026-06-01T09:30.')
      return
    }
    setError(null)
    setCommitted(targetInput)
  }

  const reset = () => {
    const value = defaultTarget()
    setTargetInput(value)
    setCommitted(value)
    setError(null)
  }

  const preset = (days: number) => () => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    d.setHours(12, 0, 0, 0)
    const value = toLocalInputValue(d)
    setTargetInput(value)
    setCommitted(value)
    setError(null)
  }

  const shareText = remaining
    ? [
        `Countdown to ${target ? target.toLocaleString() : committed}`,
        remaining.passed
          ? `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds ago`
          : `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds left`,
      ].join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="Target date"
      outputTitle="Time remaining"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Target date and time"
            htmlFor="cd-target"
            type="datetime-local"
            value={targetInput}
            onChange={setTargetInput}
            onBlur={apply}
            hint="Times are read in your own timezone."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={preset(1)}>
              In 1 day
            </Button>
            <Button variant="secondary" size="sm" onClick={preset(7)}>
              In 1 week
            </Button>
            <Button variant="secondary" size="sm" onClick={preset(30)}>
              In 30 days
            </Button>
            <Button variant="secondary" size="sm" onClick={preset(365)}>
              In 1 year
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={apply}>
              Set target
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Invalid date" message={error} onRetry={apply} />}
        </>
      }
      output={
        <>
          {!remaining || !target ? (
            <p className="text-sm text-ink-400">Pick a date and time to start the countdown.</p>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2 border-2 border-ink bg-card p-6">
                <span
                  className={`font-display text-5xl font-bold tabular-nums ${
                    remaining.passed ? 'text-ink-400' : ''
                  }`}
                >
                  {remaining.days}
                </span>
                <span className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  days
                </span>
              </div>

              <StatRow>
                <StatBox label="Days" value={remaining.days} tone="yellow" />
                <StatBox label="Hours" value={remaining.hours} tone="blue" />
                <StatBox label="Minutes" value={remaining.minutes} tone="coral" />
                <StatBox label="Seconds" value={remaining.seconds} tone="mint" />
              </StatRow>

              <div
                className={`border-2 border-ink px-3 py-2 text-sm ${
                  remaining.passed ? 'bg-accent-coral/40' : 'bg-accent-mint'
                }`}
              >
                {remaining.passed
                  ? `This date was ${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes and ${remaining.seconds} seconds ago.`
                  : `${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes and ${remaining.seconds} seconds to go.`}
              </div>

              <p className="hint">
                Target: <span className="font-mono">{target.toLocaleString()}</span>
              </p>

              <CopyButton value={shareText} label="Copy countdown" size="sm" />
            </>
          )}
        </>
      }
    />
  )
}
