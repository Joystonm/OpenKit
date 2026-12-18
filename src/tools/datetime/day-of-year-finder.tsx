import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  dayOfYear,
  formatDate,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import { parseNumber } from '../utilities/format'
import type { ToolComponentProps } from '@/types/tool'

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * Day of Year Finder — the ordinal day of a date, how many days are left in
 * the year, and the date that a given ordinal day falls on.
 */
export default function DayOfYearFinderTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))
  const [ordinal, setOrdinal] = useState<string>(String(dayOfYear(today)))
  const [year, setYear] = useState<string>(String(today.getFullYear()))

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }
    const total = isLeapYear(date.getFullYear()) ? 366 : 365
    const current = dayOfYear(date)

    return {
      error: null,
      data: {
        dayOfYear: current,
        total,
        remaining: total - current,
        percent: (current / total) * 100,
        month: MONTH_NAMES[date.getMonth()],
        weekday: weekdayName(date),
        isLeap: isLeapYear(date.getFullYear()),
      },
    }
  }, [value])

  const lookup = useMemo(() => {
    const dayValue = parseNumber(ordinal)
    const yearValue = parseNumber(year)
    if (dayValue === null || yearValue === null) return null
    const total = isLeapYear(yearValue) ? 366 : 365
    if (dayValue < 1 || dayValue > total) {
      return { error: `That year has ${total} days, so day ${dayValue} does not exist.` }
    }
    const date = new Date(yearValue, 0, dayValue)
    return {
      error: null,
      date: formatDate(date),
      weekday: weekdayName(date),
      month: MONTH_NAMES[date.getMonth()],
    }
  }, [ordinal, year])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Day of year"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="dy-date">
              Date
            </label>
            <input
              id="dy-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div className="border-2 border-ink-200 p-3">
            <span className="label">Find the date for a day number</span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="dy-ordinal">
                  Day of year
                </label>
                <input
                  id="dy-ordinal"
                  className="input font-mono"
                  inputMode="numeric"
                  value={ordinal}
                  onChange={(e) => setOrdinal(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="dy-year">
                  Year
                </label>
                <input
                  id="dy-year"
                  className="input font-mono"
                  inputMode="numeric"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </div>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setValue(toDateInputValue(today))
              setOrdinal(String(dayOfYear(today)))
              setYear(String(today.getFullYear()))
            }}
          >
            Reset to today
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Check the date"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setValue(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Day of year"
                  tone="yellow"
                  value={result.data.dayOfYear}
                  hint={`of ${result.data.total}`}
                />
                <StatBox
                  label="Days remaining"
                  tone="mint"
                  value={result.data.remaining}
                  hint="After this date"
                />
                <StatBox
                  label="Month"
                  value={result.data.month}
                  hint={result.data.weekday}
                />
                <StatBox
                  label="Through the year"
                  tone="coral"
                  value={`${result.data.percent.toFixed(1)}%`}
                  hint={result.data.isLeap ? 'A leap year' : 'A common year'}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Day {ordinal || '—'} of {year || '—'}
                </h3>
                {lookup === null ? (
                  <p className="hint">Enter a day number and a year.</p>
                ) : lookup.error ? (
                  <p className="hint">{lookup.error}</p>
                ) : (
                  <div className="border-2 border-ink bg-accent-yellow p-3">
                    <div className="font-mono text-lg font-bold">{lookup.date}</div>
                    <div className="text-sm">
                      {lookup.weekday} — {lookup.month}
                    </div>
                  </div>
                )}
              </div>

              <CopyButton
                value={
                  lookup && !lookup.error
                    ? `Day ${lookup.date} is day ${ordinal} of ${year}`
                    : `Day ${result.data.dayOfYear} of ${result.data.total}`
                }
                label="Copy result"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
