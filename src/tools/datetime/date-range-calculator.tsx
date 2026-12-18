import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  addDaysTo,
  businessDaysBetween,
  daysBetween,
  eachDayInclusive,
  formatDate,
  monthsBetween,
  parseDateInput,
  toDateInputValue,
  weekdayName,
  weekendDaysBetween,
  yearsBetween,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Date Range Calculator — everything a span of dates contains: the totals, a
 * month-by-month breakdown and the list of every day inside the range.
 */
export default function DateRangeCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [start, setStart] = useState<string>(toDateInputValue(today))
  const [end, setEnd] = useState<string>(
    toDateInputValue(new Date(today.getTime() + 30 * 86_400_000)),
  )
  const [includeEnd, setIncludeEnd] = useState(true)

  const result = useMemo(() => {
    const from = parseDateInput(start)
    const to = parseDateInput(end)
    if (!from) return { error: 'Enter a valid start date.', data: null }
    if (!to) return { error: 'Enter a valid end date.', data: null }

    const forward = daysBetween(from, to) >= 0
    const first = forward ? from : to
    const last = forward ? to : from
    const span = daysBetween(first, last)
    if (Math.abs(span) > 20_000) {
      return {
        error: 'That range is too long to list — pick a span of 20,000 days or less.',
        data: null,
      }
    }
    // Stepping back one day with a calendar helper (rather than subtracting
    // 24 hours) keeps the result on the right calendar day across a
    // daylight-saving change.
    const effectiveLast = includeEnd ? last : addDaysTo(last, -1)

    const days = eachDayInclusive(first, effectiveLast)
    if (days.length === 0) {
      return { error: 'That range contains no days.', data: null }
    }
    const business = businessDaysBetween(first, effectiveLast)
    const weekends = weekendDaysBetween(first, effectiveLast)

    const byMonth = new Map<string, number>()
    for (const day of days) {
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}`
      byMonth.set(key, (byMonth.get(key) ?? 0) + 1)
    }

    const monthRows = Array.from(byMonth.entries()).map(([key, count]) => {
      const [year, month] = key.split('-').map(Number)
      return {
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        days: count,
      }
    })

    return {
      error: null,
      data: {
        forward,
        first: formatDate(first),
        last: formatDate(effectiveLast),
        span: days.length,
        rawSpan: Math.abs(span),
        business,
        weekends,
        weeks: Math.floor(days.length / 7),
        months: monthsBetween(first, effectiveLast),
        years: yearsBetween(first, effectiveLast),
        hours: days.length * 24,
        minutes: days.length * 24 * 60,
        days,
        monthRows,
        weekdays: days.map((day) => `${formatDate(day)} ${weekdayName(day)}`),
      },
    }
  }, [end, includeEnd, start])

  const listText = result.data
    ? result.data.weekdays.join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="Range"
      outputTitle="Contents"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="dr-start">
              Start date
            </label>
            <input
              id="dr-start"
              type="date"
              className="input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="dr-end">
              End date
            </label>
            <input
              id="dr-end"
              type="date"
              className="input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm" htmlFor="dr-include">
            <input
              id="dr-include"
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--c-ink))]"
              checked={includeEnd}
              onChange={(e) => setIncludeEnd(e.target.checked)}
            />
            Include the end date in the count
          </label>

          <Button
            variant="ghost"
            onClick={() => {
              setStart(toDateInputValue(today))
              setEnd(toDateInputValue(new Date(today.getTime() + 30 * 86_400_000)))
              setIncludeEnd(true)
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
              title="Check the dates"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setStart(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Days in range"
                  tone="yellow"
                  value={result.data.span}
                  hint={includeEnd ? 'End date included' : 'End date excluded'}
                />
                <StatBox
                  label="Working days"
                  tone="mint"
                  value={result.data.business}
                  hint="Monday to Friday"
                />
                <StatBox
                  label="Weekend days"
                  tone="coral"
                  value={result.data.weekends}
                />
                <StatBox label="Full weeks" value={result.data.weeks} />
              </StatRow>

              <StatRow>
                <StatBox label="Months spanned" value={result.data.months} />
                <StatBox label="Years spanned" value={result.data.years} />
                <StatBox label="Hours" value={result.data.hours.toLocaleString('en-US')} />
                <StatBox
                  label="Minutes"
                  value={result.data.minutes.toLocaleString('en-US')}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Month by month
                </h3>
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border-2 border-ink bg-paper px-2 py-1 text-left font-display text-xs uppercase">
                        Month
                      </th>
                      <th className="border-2 border-ink bg-paper px-2 py-1 text-right font-display text-xs uppercase">
                        Days in range
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.monthRows.map((row) => (
                      <tr key={row.label}>
                        <td className="border-2 border-ink-200 px-2 py-1">{row.label}</td>
                        <td className="border-2 border-ink-200 px-2 py-1 text-right font-mono text-xs">
                          {row.days}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Every day in the range
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <CopyButton value={listText} label="Copy list" size="sm" />
                  <DownloadButton
                    value={listText}
                    filename="date-range.txt"
                    label="Download list"
                    size="sm"
                  />
                </div>
                <div className="mt-2 max-h-[280px] overflow-auto border-2 border-ink bg-paper p-2 font-mono text-xs">
                  {result.data.weekdays.join('\n')}
                </div>
              </div>

              <p className="hint">
                {result.data.first} → {result.data.last}
                {result.data.forward ? '' : ' (dates swapped to run forwards)'}
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
