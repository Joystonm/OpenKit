import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  addDaysTo,
  dayOfYear,
  endOfIsoWeek,
  formatDate,
  isoWeekOf,
  parseDateInput,
  startOfIsoWeek,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Week Number Finder — the ISO week number of a date and the dates that week
 * covers.
 */
export default function WeekNumberFinderTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }

    const iso = isoWeekOf(date)
    const start = startOfIsoWeek(date)
    const end = endOfIsoWeek(date)
    // US numbering: week 1 is the week containing 1 January and weeks start
    // on Sunday.
    const janFirst = new Date(date.getFullYear(), 0, 1)
    const usWeek =
      Math.floor((dayOfYear(date) + janFirst.getDay() - 1) / 7) + 1
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = addDaysTo(start, index)
      return {
        date: formatDate(day),
        weekday: weekdayName(day).slice(0, 3),
        today: formatDate(day) === formatDate(date),
      }
    })

    const daysInYear = new Date(date.getFullYear(), 1, 29).getMonth() === 1 ? 366 : 365

    return {
      error: null,
      data: {
        week: iso.week,
        weekYear: iso.year,
        start: formatDate(start),
        end: formatDate(end),
        usWeek,
        dayOfYear: dayOfYear(date),
        daysLeftInYear: daysInYear - dayOfYear(date),
        daysInYear,
        weekday: weekdayName(date),
        days,
      },
    }
  }, [value])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Week"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="wn-date">
              Date
            </label>
            <input
              id="wn-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <Button
            variant="ghost"
            onClick={() => setValue(toDateInputValue(today))}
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
                  label="ISO week"
                  tone="yellow"
                  value={result.data.week}
                  hint={`ISO week-numbering year ${result.data.weekYear}`}
                />
                <StatBox
                  label="Week runs"
                  tone="mint"
                  value={`${result.data.start} → ${result.data.end}`}
                  hint="Monday to Sunday"
                />
                <StatBox
                  label="US week"
                  tone="coral"
                  value={result.data.usWeek}
                  hint="Sunday-based numbering"
                />
                <StatBox
                  label="Weekday"
                  value={result.data.weekday}
                  hint={`Day ${result.data.dayOfYear} of the year`}
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Days left in year"
                  value={result.data.daysLeftInYear}
                  hint={`of ${result.data.daysInYear}`}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  The seven days of this week
                </h3>
                <ul className="flex flex-col gap-1">
                  {result.data.days.map((day) => (
                    <li
                      key={day.date}
                      className={`flex items-center justify-between gap-3 border-2 px-2 py-1 text-sm ${
                        day.today
                          ? 'border-ink bg-accent-yellow'
                          : 'border-ink-200'
                      }`}
                    >
                      <span className="font-mono text-xs">{day.date}</span>
                      <span>{day.weekday}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <CopyButton
                value={`ISO week ${result.data.week} of ${result.data.weekYear} (${result.data.start} → ${result.data.end})`}
                label="Copy week"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
