import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  daysBetween,
  daysInMonth,
  fiscalYearOf,
  formatDate,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

const START_MONTHS = MONTH_NAMES.map((name, index) => ({
  value: index + 1,
  label: name,
}))

/**
 * Fiscal Year Calculator — the fiscal year a date belongs to, when it starts
 * and ends, and how much of it has already been used.
 */
export default function FiscalYearCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))
  const [startMonth, setStartMonth] = useState<number>(1)

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }

    const fy = fiscalYearOf(date, startMonth)
    const totalDays = daysBetween(fy.start, fy.end) + 1
    const elapsed = Math.max(0, Math.min(totalDays, daysBetween(fy.start, date) + 1))
    const remaining = totalDays - elapsed

    const quarters = [0, 1, 2, 3].map((index) => {
      const qStart = new Date(fy.startYear, startMonth - 1 + index * 3, 1)
      const qEnd = new Date(
        fy.startYear,
        startMonth - 1 + index * 3 + 3,
        0,
      )
      return {
        label: `Q${index + 1}`,
        months: `${MONTH_NAMES[qStart.getMonth()].slice(0, 3)} – ${MONTH_NAMES[
          qEnd.getMonth()
        ].slice(0, 3)}`,
        start: formatDate(qStart),
        end: formatDate(qEnd),
        days: daysBetween(qStart, qEnd) + 1,
      }
    })

    const neighbours = [-1, 0, 1].map((offset) => {
      const shifted = new Date(date.getFullYear() + offset, date.getMonth(), date.getDate())
      const other = fiscalYearOf(shifted, startMonth)
      return {
        label: other.label,
        range: `${formatDate(other.start)} → ${formatDate(other.end)}`,
        current: offset === 0,
      }
    })

    return {
      error: null,
      data: {
        label: fy.label,
        start: formatDate(fy.start),
        end: formatDate(fy.end),
        startWeekday: weekdayName(fy.start),
        endWeekday: weekdayName(fy.end),
        startYear: fy.startYear,
        endYear: fy.endYear,
        totalDays,
        elapsed,
        remaining,
        percent: (elapsed / totalDays) * 100,
        quarters,
        neighbours,
        leapNote:
          daysInMonth(fy.startYear, 1) === 29 ? 'The start year is a leap year.' : null,
      },
    }
  }, [startMonth, value])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Fiscal year"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="fy-date">
              Date
            </label>
            <input
              id="fy-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="fy-start-month">
              Fiscal year starts in
            </label>
            <select
              id="fy-start-month"
              className="select"
              value={startMonth}
              onChange={(e) => setStartMonth(Number(e.target.value))}
            >
              {START_MONTHS.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
            <p className="hint">
              January means the fiscal year runs alongside the calendar year.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setValue(toDateInputValue(today))
              setStartMonth(1)
            }}
          >
            Reset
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
                  label="Fiscal year"
                  tone="yellow"
                  value={result.data.label}
                  hint={`${result.data.startYear} – ${result.data.endYear}`}
                />
                <StatBox
                  label="Runs"
                  tone="mint"
                  value={`${result.data.start} → ${result.data.end}`}
                  hint={`${result.data.totalDays} days`}
                />
                <StatBox
                  label="Days remaining"
                  tone="coral"
                  value={result.data.remaining}
                  hint={`${result.data.elapsed} elapsed`}
                />
                <StatBox
                  label="Through the year"
                  value={`${result.data.percent.toFixed(1)}%`}
                  hint={`${result.data.startWeekday} → ${result.data.endWeekday}`}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Fiscal quarters
                </h3>
                <ul className="flex flex-col gap-1">
                  {result.data.quarters.map((quarter) => (
                    <li
                      key={quarter.label}
                      className="flex items-center justify-between gap-3 border-2 border-ink-200 px-2 py-1 text-sm"
                    >
                      <span className="font-display font-bold">{quarter.label}</span>
                      <span className="font-mono text-xs">{quarter.months}</span>
                      <span className="font-mono text-xs">{quarter.days} days</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Surrounding fiscal years
                </h3>
                <ul className="flex flex-col gap-1">
                  {result.data.neighbours.map((year) => (
                    <li
                      key={year.label}
                      className={`flex items-center justify-between gap-3 border-2 px-2 py-1 text-sm ${
                        year.current ? 'border-ink bg-accent-yellow' : 'border-ink-200'
                      }`}
                    >
                      <span className="font-display font-bold">{year.label}</span>
                      <span className="font-mono text-xs">{year.range}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <CopyButton
                value={`${result.data.label}: ${result.data.start} → ${result.data.end} (${result.data.totalDays} days)`}
                label="Copy fiscal year"
                size="sm"
              />

              {result.data.leapNote && (
                <p className="hint">{result.data.leapNote}</p>
              )}
            </>
          )}
        </div>
      }
    />
  )
}
