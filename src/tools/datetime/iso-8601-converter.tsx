import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  dayOfYearUtc,
  formatDate,
  formatTime,
  isoWeekOfUtc,
  pad,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

function localOffsetLabel(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes < 0 ? '-' : '+'
  const abs = Math.abs(offsetMinutes)
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** The UTC calendar date and time of an instant, as plain parts. */
function utcParts(date: Date) {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
    weekday: date.getUTCDay(),
  }
}

/**
 * ISO 8601 Converter — reads an ISO 8601 string and writes the other
 * ISO 8601 flavours of the same moment.
 */
export default function Iso8601ConverterTool(_props: ToolComponentProps) {
  const today = new Date()
  const [input, setInput] = useState<string>(today.toISOString())
  const [source, setSource] = useState<string>(toDateInputValue(today))

  const parsed = useMemo(() => {
    const trimmed = input.trim()
    if (trimmed === '') return { error: 'Enter an ISO 8601 string.', date: null as Date | null }
    const date = new Date(trimmed)
    if (Number.isNaN(date.getTime())) {
      return { error: 'That is not a valid ISO 8601 date and time.', date: null }
    }
    return { error: null, date }
  }, [input])

  const variants = useMemo(() => {
    if (!parsed.date) return []
    const base = parsed.date
    const utc = utcParts(base)

    const week = isoWeekOfUtc(utc.year, utc.month, utc.day)
    const isoWeekday = utc.weekday === 0 ? 7 : utc.weekday

    const offsetMinutes = -base.getTimezoneOffset()
    const sign = offsetMinutes < 0 ? '-' : '+'
    const abs = Math.abs(offsetMinutes)
    const offset = `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`

    const utcDate = `${utc.year}-${pad(utc.month)}-${pad(utc.day)}`
    const utcTime = `${pad(utc.hour)}:${pad(utc.minute)}:${pad(utc.second)}`
    const basicDate = `${utc.year}${pad(utc.month)}${pad(utc.day)}`
    const basicTime = `${pad(utc.hour)}${pad(utc.minute)}${pad(utc.second)}`

    const localDate = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`
    const localTime = `${pad(base.getHours())}:${pad(base.getMinutes())}:${pad(base.getSeconds())}`

    return [
      { label: 'Calendar date (UTC)', value: utcDate },
      { label: 'Basic calendar date (UTC)', value: basicDate },
      { label: 'Week date (UTC)', value: `${week.year}-W${pad(week.week)}-${isoWeekday}` },
      {
        label: 'Ordinal date (UTC)',
        value: `${utc.year}-${pad(dayOfYearUtc(utc.year, utc.month, utc.day))}`,
      },
      { label: 'Date and time, UTC', value: `${utcDate}T${utcTime}Z` },
      { label: 'Basic date and time, UTC', value: `${basicDate}T${basicTime}Z` },
      { label: 'Date and time, local offset', value: `${localDate}T${localTime}${offset}` },
    ]
  }, [parsed.date])

  const sourceDate = useMemo(() => {
    const parsedSource = new Date(`${source}T12:00:00`)
    return Number.isNaN(parsedSource.getTime()) ? new Date() : parsedSource
  }, [source])

  /** Fill the ISO string from the picked calendar date, at noon local time. */
  const applySource = (value: string) => {
    setSource(value)
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!match) return
    const noon = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
    if (!Number.isNaN(noon.getTime())) setInput(noon.toISOString())
  }

  return (
    <ToolShell
      inputTitle="ISO 8601"
      outputTitle="Formats"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="iso-input">
              ISO 8601 string
            </label>
            <input
              id="iso-input"
              className="input font-mono"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="2024-05-06T12:30:00Z"
            />
            <p className="hint mt-1">
              Offsets are honoured: `2024-05-06T12:30:00+02:00` is read as that
              exact moment. A date and time without an offset is read as local
              time.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="iso-source">
              Generate from a date
            </label>
            <input
              id="iso-source"
              type="date"
              className="input font-mono"
              value={source}
              onChange={(e) => applySource(e.target.value)}
            />
            <p className="hint mt-1">
              Fills the string above with that date at noon in your own time
              zone.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setInput(new Date().toISOString())
              setSource(toDateInputValue(new Date()))
            }}
          >
            Reset to now
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {parsed.error || !parsed.date ? (
            <ErrorState
              title="Cannot read the string"
              message={parsed.error ?? 'Something went wrong.'}
              onRetry={() => setInput(new Date().toISOString())}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Parsed as"
                  tone="yellow"
                  value={parsed.date.toISOString()}
                  hint="UTC"
                />
                <StatBox
                  label="Local time"
                  tone="mint"
                  value={`${formatDate(parsed.date)} ${formatTime(parsed.date)}`}
                  hint={weekdayName(parsed.date)}
                />
                <StatBox
                  label="Unix time"
                  value={String(Math.floor(parsed.date.getTime() / 1000))}
                  hint={`${parsed.date.getTime()} ms`}
                />
                <StatBox
                  label="Your offset"
                  tone="coral"
                  value={localOffsetLabel(parsed.date)}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  The same moment in other ISO 8601 formats
                </h3>
                <ul className="flex flex-col gap-1">
                  {variants.map((variant) => (
                    <li
                      key={variant.label}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink-200 px-2 py-1"
                    >
                      <span className="text-sm">{variant.label}</span>
                      <span className="font-mono text-xs">{variant.value}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <CopyButton
                value={variants.map((v) => `${v.label}: ${v.value}`).join('\n')}
                label="Copy all formats"
                size="sm"
              />

              <p className="hint">
                The date picker above sets the moment to {formatDate(sourceDate)}{' '}
                at noon in your own time zone. The formats listed are the same
                moment written in each ISO 8601 flavour.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
