import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  businessDaysBetween,
  daysBetween,
  parseDateInput,
  toDateInputValue,
  weekdayName,
  weekendDaysBetween,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Business Days Calculator — working days between two dates, with weekends
 * and a custom holiday list excluded.
 */
export default function BusinessDaysCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [start, setStart] = useState<string>(toDateInputValue(today))
  const [end, setEnd] = useState<string>(toDateInputValue(today))
  const [excludeWeekends, setExcludeWeekends] = useState(true)
  const [holidays, setHolidays] = useState<string[]>([])
  const [holidayInput, setHolidayInput] = useState<string>('')
  const [holidayError, setHolidayError] = useState<string | null>(null)

  const holidaySet = useMemo(() => new Set(holidays), [holidays])

  const result = useMemo(() => {
    const from = parseDateInput(start)
    const to = parseDateInput(end)
    if (!from) return { error: 'Enter a valid start date.', data: null }
    if (!to) return { error: 'Enter a valid end date.', data: null }

    const totalDays = daysBetween(from, to)
    const business = businessDaysBetween(from, to, holidaySet, excludeWeekends)
    const weekends = weekendDaysBetween(from, to)
    const holidaysInRange = holidays.filter((h) => {
      const date = parseDateInput(h)
      if (!date) return false
      const offset = daysBetween(from, date)
      return offset >= 0 && offset <= totalDays
    })

    return {
      error: null,
      data: {
        totalDays: Math.abs(totalDays),
        business,
        weekends,
        holidaysInRange,
        workingDaysWithoutHolidays: businessDaysBetween(from, to),
        totalHours: business * 8,
      },
    }
  }, [end, excludeWeekends, holidaySet, holidays, start])

  const addHoliday = () => {
    const date = parseDateInput(holidayInput)
    if (!date) {
      setHolidayError('Enter the holiday as YYYY-MM-DD.')
      return
    }
    const key = toDateInputValue(date)
    if (holidays.includes(key)) {
      setHolidayError('That date is already in the list.')
      return
    }
    setHolidays((current) => [...current, key].sort())
    setHolidayInput('')
    setHolidayError(null)
  }

  const holidayDates = useMemo(
    () =>
      holidays.map((h) => {
        const date = parseDateInput(h)
        return {
          key: h,
          label: date ? `${h} (${weekdayName(date)})` : h,
        }
      }),
    [holidays],
  )

  return (
    <ToolShell
      inputTitle="Range"
      outputTitle="Working days"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="bd-start">
              Start date
            </label>
            <input
              id="bd-start"
              type="date"
              className="input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="bd-end">
              End date
            </label>
            <input
              id="bd-end"
              type="date"
              className="input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm" htmlFor="bd-weekends">
            <input
              id="bd-weekends"
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--c-ink))]"
              checked={excludeWeekends}
              onChange={(e) => setExcludeWeekends(e.target.checked)}
            />
            Exclude Saturdays and Sundays
          </label>

          <div className="border-2 border-ink-200 p-3">
            <span className="label">Holidays</span>
            <div className="flex gap-2">
              <input
                id="bd-holiday"
                className="input font-mono"
                value={holidayInput}
                onChange={(e) => {
                  setHolidayInput(e.target.value)
                  setHolidayError(null)
                }}
                placeholder="YYYY-MM-DD"
                aria-label="Holiday date"
              />
              <Button variant="secondary" onClick={addHoliday}>
                Add
              </Button>
            </div>
            {holidayError && <p className="hint mt-1">{holidayError}</p>}
            {holidayDates.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1">
                {holidayDates.map((holiday) => (
                  <li
                    key={holiday.key}
                    className="flex items-center justify-between gap-2 border-2 border-ink-200 px-2 py-1 text-sm"
                  >
                    <span className="font-mono text-xs">{holiday.label}</span>
                    <IconButton
                      label={`Remove the holiday on ${holiday.key}`}
                      variant="ghost"
                      onClick={() =>
                        setHolidays((current) =>
                          current.filter((h) => h !== holiday.key),
                        )
                      }
                    >
                      ×
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setStart(toDateInputValue(today))
              setEnd(toDateInputValue(today))
              setExcludeWeekends(true)
              setHolidays([])
              setHolidayInput('')
              setHolidayError(null)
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
                  label="Working days"
                  tone="yellow"
                  value={result.data.business}
                  hint={
                    excludeWeekends
                      ? 'Weekends and holidays removed'
                      : 'Holidays removed, weekends kept'
                  }
                />
                <StatBox
                  label="Total days"
                  tone="mint"
                  value={result.data.totalDays}
                  hint="Calendar days in the range"
                />
                <StatBox
                  label="Weekend days"
                  tone="coral"
                  value={result.data.weekends}
                  hint={excludeWeekends ? 'Excluded from the count' : 'Still counted'}
                />
                <StatBox
                  label="Holidays in range"
                  value={result.data.holidaysInRange.length}
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Working hours (8h day)"
                  value={result.data.totalHours}
                  hint="Weekdays × 8 hours"
                />
                <StatBox
                  label="Without holidays"
                  value={result.data.workingDaysWithoutHolidays}
                  hint="Weekdays only"
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Holidays in this range
                </h3>
                {result.data.holidaysInRange.length === 0 ? (
                  <p className="hint">None of your listed holidays fall in this range.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {result.data.holidaysInRange.map((holiday) => (
                      <li
                        key={holiday}
                        className="border-2 border-ink-200 px-2 py-1 font-mono text-xs"
                      >
                        {holiday}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <CopyButton
                value={`Working days: ${result.data.business}\nTotal days: ${result.data.totalDays}\nWeekend days: ${result.data.weekends}\nHolidays: ${result.data.holidaysInRange.join(', ') || 'none'}`}
                label="Copy summary"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
