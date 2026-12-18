import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  formatDate,
  formatTime,
  formatUtcDateTime,
  relativeTime,
  weekdayNameUtc,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Unix Time Converter — a focused Unix-time workbench.
 *
 * Reads a timestamp in seconds or milliseconds (including negative values
 * from before 1970) and reports the ISO string, the UTC and local readings,
 * and turns a date back into a Unix timestamp.
 */
export default function UnixTimeConverterTool(_props: ToolComponentProps) {
  const [timestamp, setTimestamp] = useState<string>('1700000000')
  const [unit, setUnit] = useState<'seconds' | 'milliseconds'>('seconds')
  const [dateInput, setDateInput] = useState<string>('')

  const parsed = useMemo(() => {
    const trimmed = timestamp.trim()
    if (trimmed === '') return { error: 'Enter a Unix timestamp.', date: null as Date | null }
    if (!/^-?\d+$/.test(trimmed)) {
      return { error: 'A Unix timestamp is a whole number.', date: null }
    }
    const value = Number(trimmed)
    const ms = unit === 'seconds' ? value * 1000 : value
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) {
      return { error: 'That timestamp is out of range.', date: null }
    }
    return { error: null, date }
  }, [timestamp, unit])

  const reverse = useMemo(() => {
    const trimmed = dateInput.trim()
    if (trimmed === '') return null
    const date = new Date(trimmed)
    if (Number.isNaN(date.getTime())) return null
    return {
      seconds: Math.floor(date.getTime() / 1000),
      milliseconds: date.getTime(),
      iso: date.toISOString(),
    }
  }, [dateInput])

  return (
    <ToolShell
      inputTitle="Unix time"
      outputTitle="Reading"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="utc-input">
              Unix timestamp
            </label>
            <input
              id="utc-input"
              className="input font-mono"
              inputMode="numeric"
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="utc-unit">
              Unit
            </label>
            <select
              id="utc-unit"
              className="select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'seconds' | 'milliseconds')}
            >
              <option value="seconds">Seconds</option>
              <option value="milliseconds">Milliseconds</option>
            </select>
          </div>

          <div>
            <label className="label" htmlFor="utc-date">
              Date to timestamp (optional)
            </label>
            <input
              id="utc-date"
              type="datetime-local"
              className="input font-mono"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
            />
            <p className="hint mt-1">
              Filled from your local time zone. Negative timestamps (before
              1970) are supported.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setTimestamp('1700000000')
              setUnit('seconds')
              setDateInput('')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {parsed.error || !parsed.date ? (
            <ErrorState
              title="Cannot read the timestamp"
              message={parsed.error ?? 'Something went wrong.'}
              onRetry={() => setTimestamp('1700000000')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="ISO 8601"
                  tone="yellow"
                  value={parsed.date.toISOString()}
                  hint="UTC"
                />
                <StatBox
                  label="UTC"
                  tone="mint"
                  value={formatUtcDateTime(parsed.date)}
                  hint={weekdayNameUtc(parsed.date)}
                />
                <StatBox
                  label="Local time"
                  value={`${formatDate(parsed.date)} ${formatTime(parsed.date)}`}
                  hint="Your browser time zone"
                />
                <StatBox label="Relative" tone="coral" value={relativeTime(parsed.date)} />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={parsed.date.toISOString()} label="Copy ISO" size="sm" />
                <CopyButton
                  value={String(Math.floor(parsed.date.getTime() / 1000))}
                  label="Copy seconds"
                  size="sm"
                />
                <CopyButton value={String(parsed.date.getTime())} label="Copy ms" size="sm" />
              </div>
            </>
          )}

          {reverse && (
            <div className="border-2 border-ink bg-paper p-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                From a date
              </h3>
              <p className="mt-1 font-mono text-sm">
                {reverse.seconds} seconds · {reverse.milliseconds} ms
              </p>
              <p className="font-mono text-xs text-ink-600">{reverse.iso}</p>
            </div>
          )}
        </div>
      }
    />
  )
}
