import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  businessDaysBetween,
  daysBetween,
  formatDate,
  formatDuration,
  monthsBetween,
  parseDateInput,
  toDateInputValue,
  weekendDaysBetween,
  yearsBetween,
} from '../datetime/date-utils'
import { formatGrouped } from './format'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Date Difference Calculator — the span between two dates, broken into days,
 * weeks, months, years, business days and hours.
 */
export default function DateDifferenceCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [start, setStart] = useState<string>(toDateInputValue(today))
  const [end, setEnd] = useState<string>(toDateInputValue(today))

  const result = useMemo(() => {
    const from = parseDateInput(start)
    const to = parseDateInput(end)
    if (!from) return { error: 'Enter a valid start date in YYYY-MM-DD format.', data: null }
    if (!to) return { error: 'Enter a valid end date in YYYY-MM-DD format.', data: null }

    // The span is measured in whole calendar days so a daylight-saving change
    // in between never shortens or lengthens it by an hour.
    const signedDays = daysBetween(from, to)
    const totalDays = Math.abs(signedDays)
    const backwards = signedDays < 0
    const totalMs = totalDays * MS_PER_DAY

    const months = Math.abs(monthsBetween(from, to))
    const years = Math.abs(yearsBetween(from, to))

    const rows = [
      ['Total days', formatGrouped(totalDays)],
      ['Total weeks', formatGrouped(Math.floor(totalDays / 7))],
      ['Total months', formatGrouped(months)],
      ['Total years', formatGrouped(years)],
      ['Business days (Mon–Fri)', formatGrouped(businessDaysBetween(from, to))],
      ['Weekend days (Sat–Sun)', formatGrouped(weekendDaysBetween(from, to))],
      ['Total hours', formatGrouped(Math.floor(totalMs / MS_PER_HOUR))],
      ['Total minutes', formatGrouped(Math.floor(totalMs / MS_PER_MINUTE))],
    ]

    return {
      error: null,
      data: {
        totalDays,
        weeks: Math.floor(totalDays / 7),
        leftoverDays: totalDays % 7,
        months,
        years,
        businessDays: businessDaysBetween(from, to),
        weekendDays: weekendDaysBetween(from, to),
        hours: Math.floor(totalMs / MS_PER_HOUR),
        minutes: Math.floor(totalMs / MS_PER_MINUTE),
        seconds: Math.floor(totalMs / 1000),
        duration: formatDuration(totalMs),
        startDate: formatDate(from),
        endDate: formatDate(to),
        backwards,
        rows,
      },
    }
  }, [end, start])

  return (
    <ToolShell
      inputTitle="Dates"
      outputTitle="Difference"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="dd-start">
              Start date
            </label>
            <input
              id="dd-start"
              type="date"
              className="input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="dd-end">
              End date
            </label>
            <input
              id="dd-end"
              type="date"
              className="input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setStart(toDateInputValue(today))
              setEnd(toDateInputValue(today))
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
              title="Check the dates"
              message={result.error ?? 'Unable to calculate the difference.'}
              onRetry={() => setStart(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Total days"
                  tone="yellow"
                  value={formatGrouped(result.data.totalDays)}
                  hint={`${formatGrouped(result.data.weeks)} weeks and ${result.data.leftoverDays} days`}
                />
                <StatBox
                  label="Business days"
                  tone="mint"
                  value={formatGrouped(result.data.businessDays)}
                  hint="Monday to Friday, weekends excluded"
                />
                <StatBox
                  label="Weekend days"
                  tone="coral"
                  value={formatGrouped(result.data.weekendDays)}
                />
                <StatBox
                  label="Months and years"
                  value={`${formatGrouped(result.data.months)} / ${formatGrouped(
                    result.data.years,
                  )}`}
                  hint="Whole calendar months / years"
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Breakdown
                </h3>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-2 border-ink bg-paper px-2 py-1 text-left font-display text-xs uppercase">
                        Measure
                      </th>
                      <th className="border-2 border-ink bg-paper px-2 py-1 text-right font-display text-xs uppercase">
                        Value
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.rows.map(([label, value]) => (
                      <tr key={label}>
                        <td className="border-2 border-ink-200 px-2 py-1">{label}</td>
                        <td className="border-2 border-ink-200 px-2 py-1 text-right font-mono text-xs">
                          {value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="hint">
                {result.data.startDate} → {result.data.endDate} ·{' '}
                {result.data.duration}
                {result.data.backwards ? ' (the end date is before the start date)' : ''}
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
