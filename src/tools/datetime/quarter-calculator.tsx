import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  daysBetween,
  formatDate,
  parseDateInput,
  quarterOf,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Quarter Calculator — which quarter a date falls in, when it starts and
 * ends, and how much of it is already behind you.
 */
export default function QuarterCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }

    const quarter = quarterOf(date)
    const startMonth = (quarter.quarter - 1) * 3
    const totalDays = daysBetween(quarter.start, quarter.end) + 1
    const elapsed = daysBetween(quarter.start, date) + 1
    const remaining = totalDays - elapsed

    const allQuarters = [1, 2, 3, 4].map((number) => {
      const qStart = new Date(date.getFullYear(), (number - 1) * 3, 1)
      const qEnd = new Date(date.getFullYear(), number * 3, 0)
      return {
        number,
        label: `Q${number}`,
        range: `${MONTH_NAMES[(number - 1) * 3].slice(0, 3)} – ${MONTH_NAMES[
          number * 3 - 1
        ].slice(0, 3)}`,
        start: formatDate(qStart),
        end: formatDate(qEnd),
        days: daysBetween(qStart, qEnd) + 1,
        current: number === quarter.quarter,
      }
    })

    return {
      error: null,
      data: {
        quarter: quarter.quarter,
        label: `Q${quarter.quarter} ${date.getFullYear()}`,
        start: formatDate(quarter.start),
        end: formatDate(quarter.end),
        startWeekday: weekdayName(quarter.start),
        endWeekday: weekdayName(quarter.end),
        totalDays,
        elapsed,
        remaining,
        percent: (elapsed / totalDays) * 100,
        allQuarters,
        year: date.getFullYear(),
        startMonth: MONTH_NAMES[startMonth],
      },
    }
  }, [value])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Quarter"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="qc-date">
              Date
            </label>
            <input
              id="qc-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <Button variant="ghost" onClick={() => setValue(toDateInputValue(today))}>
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
                  label="Quarter"
                  tone="yellow"
                  value={result.data.label}
                  hint={`Starts ${result.data.startWeekday}`}
                />
                <StatBox
                  label="Quarter runs"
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
                  label="Through the quarter"
                  value={`${result.data.percent.toFixed(1)}%`}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  All four quarters of {result.data.year}
                </h3>
                <ul className="flex flex-col gap-1">
                  {result.data.allQuarters.map((quarter) => (
                    <li
                      key={quarter.number}
                      className={`flex items-center justify-between gap-3 border-2 px-2 py-1 text-sm ${
                        quarter.current ? 'border-ink bg-accent-yellow' : 'border-ink-200'
                      }`}
                    >
                      <span className="font-display font-bold">{quarter.label}</span>
                      <span className="font-mono text-xs">{quarter.range}</span>
                      <span className="font-mono text-xs">{quarter.days} days</span>
                    </li>
                  ))}
                </ul>
              </div>

              <CopyButton
                value={`${result.data.label}: ${result.data.start} → ${result.data.end} (${result.data.totalDays} days)`}
                label="Copy quarter"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
