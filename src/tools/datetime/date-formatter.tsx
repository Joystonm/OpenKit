import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { formatDate, pad, toDateTimeInputValue } from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

interface Parts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
  weekday: number
  offsetLabel: string
  offsetBasic: string
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

/**
 * The token table.
 *
 * Tokens are matched on whole runs of letters, so ordinary words in a pattern
 * (`Jan`, `at`, `GMT`) are left alone — only a run that is exactly one of
 * these names is replaced.
 */
const TOKENS: Record<string, (parts: Parts) => string> = {
  YYYY: (p) => String(p.year),
  YY: (p) => pad(p.year % 100),
  MMMM: (p) => MONTH_NAMES[p.month - 1],
  MMM: (p) => MONTH_NAMES[p.month - 1].slice(0, 3),
  MM: (p) => pad(p.month),
  M: (p) => String(p.month),
  DD: (p) => pad(p.day),
  D: (p) => String(p.day),
  dddd: (p) => WEEKDAYS[p.weekday],
  ddd: (p) => WEEKDAYS[p.weekday].slice(0, 3),
  HH: (p) => pad(p.hour),
  H: (p) => String(p.hour),
  hh: (p) => pad(p.hour % 12 === 0 ? 12 : p.hour % 12),
  h: (p) => String(p.hour % 12 === 0 ? 12 : p.hour % 12),
  mm: (p) => pad(p.minute),
  ss: (p) => pad(p.second),
  SSS: (p) => pad(p.millisecond, 3),
  A: (p) => (p.hour < 12 ? 'AM' : 'PM'),
  a: (p) => (p.hour < 12 ? 'am' : 'pm'),
  Z: (p) => p.offsetLabel,
  ZZ: (p) => p.offsetBasic,
  z: (p) => p.offsetLabel,
  zz: (p) => p.offsetBasic,
}

interface OffsetOption {
  value: string
  label: string
  minutes: number | null
}

function buildOffsetOptions(): OffsetOption[] {
  const options: OffsetOption[] = [
    { value: 'local', label: 'Local time zone', minutes: null },
    { value: 'utc', label: 'UTC', minutes: 0 },
  ]
  const zones: [number, string][] = [
    [-12, 'UTC−12:00'],
    [-9, 'UTC−09:00'],
    [-6, 'UTC−06:00'],
    [-5, 'UTC−05:00'],
    [-3, 'UTC−03:00'],
    [-3.5, 'UTC−03:30'],
    [0, 'UTC+00:00'],
    [1, 'UTC+01:00'],
    [2, 'UTC+02:00'],
    [3, 'UTC+03:00'],
    [3.5, 'UTC+03:30'],
    [4, 'UTC+04:00'],
    [4.5, 'UTC+04:30'],
    [5, 'UTC+05:00'],
    [5.5, 'UTC+05:30'],
    [5.75, 'UTC+05:45'],
    [7, 'UTC+07:00'],
    [8, 'UTC+08:00'],
    [9, 'UTC+09:00'],
    [9.5, 'UTC+09:30'],
    [10, 'UTC+10:00'],
    [11, 'UTC+11:00'],
    [12, 'UTC+12:00'],
    [13, 'UTC+13:00'],
    [14, 'UTC+14:00'],
  ]
  for (const [hours, label] of zones) {
    const minutes = Math.round(hours * 60)
    options.push({
      value: String(minutes),
      label: `${label.replace('−', '-')} (${hours > 0 ? '+' : ''}${hours})`,
      minutes,
    })
  }
  return options
}

const OFFSETS = buildOffsetOptions()

/** The wall-clock components of an instant, shifted to the chosen offset. */
function partsFor(date: Date, offsetMinutes: number | null): Parts {
  const localOffset = -date.getTimezoneOffset()
  const target = offsetMinutes === null ? localOffset : offsetMinutes
  const shifted = new Date(date.getTime() + (target - localOffset) * 60000)

  const sign = target < 0 ? '-' : '+'
  const abs = Math.abs(target)
  const offsetLabel = `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  const offsetBasic = `${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    millisecond: shifted.getUTCMilliseconds(),
    weekday: shifted.getUTCDay(),
    offsetLabel,
    offsetBasic,
  }
}

/** Render a date with a token pattern. */
export function formatWithTokens(
  date: Date,
  pattern: string,
  offsetMinutes: number | null,
): string {
  const parts = partsFor(date, offsetMinutes)
  return pattern.replace(/[A-Za-z]+/g, (run) => {
    const token = TOKENS[run]
    return token ? token(parts) : run
  })
}

interface Preset {
  label: string
  pattern: string
  note: string
}

const PRESETS: Preset[] = [
  { label: 'RFC 2822', pattern: 'ddd, DD MMM YYYY HH:mm:ss ZZ', note: 'Email headers' },
  { label: 'RFC 3339', pattern: 'YYYY-MM-DDTHH:mm:ssZ', note: 'ISO 8601 with offset' },
  { label: 'HTTP date', pattern: 'ddd, DD MMM YYYY HH:mm:ss GMT', note: 'HTTP headers' },
  { label: 'ISO 8601', pattern: 'YYYY-MM-DDTHH:mm:ss.SSSZ', note: 'With milliseconds' },
  { label: 'Jan 2, 2006', pattern: 'MMM D, YYYY', note: 'Short month, no padding' },
  { label: 'Long date', pattern: 'MMMM D, YYYY', note: 'Full month name' },
  { label: 'US style', pattern: 'MM/DD/YYYY', note: 'Month first' },
  { label: 'EU style', pattern: 'DD/MM/YYYY', note: 'Day first' },
  { label: '12-hour time', pattern: 'h:mm A', note: 'With AM/PM' },
  { label: 'File name', pattern: 'YYYY-MM-DD_HH-mm-ss', note: 'Safe for file names' },
]

/**
 * Date Formatter — renders a date in a long list of standard formats and in
 * your own token pattern, optionally in a fixed UTC offset.
 */
export default function DateFormatterTool(_props: ToolComponentProps) {
  const now = new Date()
  const [value, setValue] = useState<string>(toDateTimeInputValue(now))
  const [pattern, setPattern] = useState<string>('YYYY-MM-DD HH:mm:ss')
  const [offset, setOffset] = useState<string>('local')

  const date = useMemo(() => {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }, [value])

  const offsetMinutes = useMemo(() => {
    const option = OFFSETS.find((o) => o.value === offset)
    return option ? option.minutes : null
  }, [offset])

  const output = useMemo(() => {
    if (!date) return []
    return PRESETS.map((preset) => ({
      label: preset.label,
      note: preset.note,
      value: formatWithTokens(date, preset.pattern, offsetMinutes),
    }))
  }, [date, offsetMinutes])

  const custom = useMemo(() => {
    if (!date) return ''
    return formatWithTokens(date, pattern, offsetMinutes)
  }, [date, offsetMinutes, pattern])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Formatted"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="df-date">
              Date and time
            </label>
            <input
              id="df-date"
              type="datetime-local"
              className="input font-mono"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="df-offset">
              Time zone offset
            </label>
            <select
              id="df-offset"
              className="select"
              value={offset}
              onChange={(e) => setOffset(e.target.value)}
            >
              {OFFSETS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              A fixed offset shifts the wall clock; the underlying moment never
              changes.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="df-pattern">
              Custom pattern
            </label>
            <input
              id="df-pattern"
              className="input font-mono"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
            />
            <p className="hint mt-1">
              Tokens: YYYY, YY, MMMM, MMM, MM, M, DD, D, dddd, ddd, HH, H, hh,
              h, mm, ss, SSS, A, a, Z, ZZ. Words that are not tokens stay
              exactly as written.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setValue(toDateTimeInputValue(new Date()))
              setPattern('YYYY-MM-DD HH:mm:ss')
              setOffset('local')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {!date ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Pick a valid date and time.
            </div>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Your pattern"
                  tone="yellow"
                  value={custom}
                  hint={pattern}
                />
                <StatBox
                  label="ISO 8601"
                  tone="mint"
                  value={date.toISOString()}
                  hint="UTC"
                />
                <StatBox label="Local date" value={formatDate(date)} />
                <StatBox
                  label="Offset"
                  tone="coral"
                  value={
                    offsetMinutes === null
                      ? 'Browser zone'
                      : `${offsetMinutes < 0 ? '-' : '+'}${pad(
                          Math.floor(Math.abs(offsetMinutes) / 60),
                        )}:${pad(Math.abs(offsetMinutes) % 60)}`
                  }
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Standard formats
                </h3>
                <ul className="flex flex-col gap-1">
                  {output.map((entry) => (
                    <li
                      key={entry.label}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink-200 px-2 py-1"
                    >
                      <span className="min-w-0">
                        <span className="font-display text-xs font-bold uppercase tracking-wider">
                          {entry.label}
                        </span>
                        <span className="ml-2 text-[11px] text-ink-400">{entry.note}</span>
                      </span>
                      <span className="font-mono text-xs">{entry.value}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <CopyButton
                value={[
                  `Custom (${pattern}): ${custom}`,
                  ...output.map((entry) => `${entry.label}: ${entry.value}`),
                ].join('\n')}
                label="Copy all formats"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
