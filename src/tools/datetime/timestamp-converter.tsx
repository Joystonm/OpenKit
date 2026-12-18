import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatDate, formatTime, relativeTime, weekdayName } from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Timestamp Converter — a Unix timestamp in either unit, next to its ISO 8601
 * and local forms, with a live "now" reading.
 */
export default function TimestampConverterTool(_props: ToolComponentProps) {
  const [input, setInput] = useState<string>(String(Math.floor(Date.now() / 1000)))
  const [unit, setUnit] = useState<'auto' | 'seconds' | 'milliseconds'>('auto')
  const [now, setNow] = useState<number>(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const parsed = useMemo(() => {
    const trimmed = input.trim()
    if (trimmed === '') {
      return { error: 'Enter a Unix timestamp.', date: null as Date | null }
    }
    if (!/^-?\d+$/.test(trimmed)) {
      return { error: 'A Unix timestamp is a whole number of seconds or milliseconds.', date: null }
    }
    const value = Number(trimmed)
    const magnitude = Math.abs(value)
    const resolvedUnit =
      unit === 'auto' ? (magnitude >= 1e11 ? 'milliseconds' : 'seconds') : unit
    const ms = resolvedUnit === 'seconds' ? value * 1000 : value
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) {
      return { error: 'That timestamp is out of range.', date: null }
    }
    return { error: null, date, resolvedUnit }
  }, [input, unit])

  const nowDate = new Date(now)

  return (
    <ToolShell
      inputTitle="Timestamp"
      outputTitle="Converted"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="ts-input">
              Unix timestamp
            </label>
            <input
              id="ts-input"
              className="input font-mono"
              inputMode="numeric"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="ts-unit">
              Unit
            </label>
            <select
              id="ts-unit"
              className="select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'auto' | 'seconds' | 'milliseconds')}
            >
              <option value="auto">Detect automatically</option>
              <option value="seconds">Seconds</option>
              <option value="milliseconds">Milliseconds</option>
            </select>
            <p className="hint mt-1">
              Values with 11 or more digits are read as milliseconds.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>
              Use now
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setInput(String(Math.floor(Date.now() / 1000)))
                setUnit('auto')
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {parsed.error || !parsed.date ? (
            <ErrorState
              title="Cannot read the timestamp"
              message={parsed.error ?? 'Something went wrong.'}
              onRetry={() => setInput(String(Math.floor(Date.now() / 1000)))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="ISO 8601 (UTC)"
                  tone="yellow"
                  value={parsed.date.toISOString()}
                />
                <StatBox
                  label="Local date"
                  tone="mint"
                  value={formatDate(parsed.date)}
                  hint={weekdayName(parsed.date)}
                />
                <StatBox
                  label="Local time"
                  value={formatTime(parsed.date)}
                  hint={`${parsed.resolvedUnit === 'seconds' ? 'seconds' : 'milliseconds'} in`}
                />
                <StatBox label="Relative" tone="coral" value={relativeTime(parsed.date)} />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={parsed.date.toISOString()} label="Copy ISO string" size="sm" />
                <CopyButton
                  value={String(Math.floor(parsed.date.getTime() / 1000))}
                  label="Copy seconds"
                  size="sm"
                />
              </div>

              <div className="border-2 border-ink bg-accent-yellow p-3">
                <div className="font-display text-xs font-bold uppercase tracking-wider">
                  Right now
                </div>
                <div className="mt-1 font-mono text-sm">
                  {Math.floor(now / 1000)} s · {now} ms
                </div>
                <div className="font-mono text-xs text-ink-600">
                  {nowDate.toISOString()} · {formatDate(nowDate)}{' '}
                  {formatTime(nowDate)}
                </div>
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
