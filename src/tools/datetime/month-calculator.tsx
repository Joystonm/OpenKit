import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  addMonthsTo,
  daysInMonth,
  formatDate,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import { parseNumber } from '../utilities/format'
import type { ToolComponentProps } from '@/types/tool'

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/**
 * Month Calculator — the shape of a month: how many days it has, which day it
 * starts on, a calendar grid, and the date you land on when you add or
 * subtract months.
 */
export default function MonthCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))
  const [amount, setAmount] = useState<string>('1')

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }

    const year = date.getFullYear()
    const month = date.getMonth()
    const total = daysInMonth(year, month)
    const first = new Date(year, month, 1)
    const last = new Date(year, month, total)
    const leading = first.getDay()
    const cells: (Date | null)[] = []
    for (let i = 0; i < leading; i += 1) cells.push(null)
    for (let day = 1; day <= total; day += 1) cells.push(new Date(year, month, day))
    while (cells.length % 7 !== 0) cells.push(null)

    const weeks = cells.length / 7

    return {
      error: null,
      data: {
        label: `${MONTH_NAMES[month]} ${year}`,
        total,
        firstWeekday: weekdayName(first),
        lastWeekday: weekdayName(last),
        lastDate: formatDate(last),
        weeks,
        cells: cells.map((cell) =>
          cell
            ? {
                day: cell.getDate(),
                iso: formatDate(cell),
                isToday: formatDate(cell) === formatDate(today),
                isSelected: formatDate(cell) === formatDate(date),
                weekend: cell.getDay() === 0 || cell.getDay() === 6,
              }
            : null,
        ),
      },
    }
  }, [value])

  const shift = useMemo(() => {
    const date = parseDateInput(value)
    const count = parseNumber(amount)
    if (!date || count === null) return null
    const months = Math.trunc(count)
    const moved = addMonthsTo(date, months)
    return {
      months,
      date: formatDate(moved),
      weekday: weekdayName(moved),
      monthLabel: `${MONTH_NAMES[moved.getMonth()]} ${moved.getFullYear()}`,
    }
  }, [amount, value])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Month"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="mc-date">
              Date
            </label>
            <input
              id="mc-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div className="border-2 border-ink-200 p-3">
            <label className="label" htmlFor="mc-amount">
              Add or subtract months
            </label>
            <input
              id="mc-amount"
              className="input font-mono"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className="hint">
              A negative number moves backwards. Short months clamp to their
              last day.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setValue(toDateInputValue(today))
              setAmount('1')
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
                  label="Month"
                  tone="yellow"
                  value={result.data.label}
                  hint={`${result.data.total} days`}
                />
                <StatBox
                  label="Starts on"
                  tone="mint"
                  value={result.data.firstWeekday}
                />
                <StatBox
                  label="Ends on"
                  tone="coral"
                  value={result.data.lastWeekday}
                  hint={result.data.lastDate}
                />
                <StatBox
                  label="Calendar weeks"
                  value={result.data.weeks}
                  hint="Rows in the grid"
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  {result.data.label}
                </h3>
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      {WEEKDAY_INITIALS.map((initial, index) => (
                        <th
                          key={`${initial}-${index}`}
                          className="border-2 border-ink bg-paper px-1 py-1 text-center font-display text-xs uppercase"
                        >
                          {initial}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: result.data.weeks }, (_, week) => (
                      <tr key={week}>
                        {result.data.cells.slice(week * 7, week * 7 + 7).map((cell, index) => (
                          <td
                            key={index}
                            className={`border-2 border-ink-200 px-1 py-1 text-center font-mono text-xs ${
                              cell === null
                                ? 'bg-paper'
                                : cell.isSelected
                                  ? 'bg-accent-yellow font-bold'
                                  : cell.weekend
                                    ? 'text-ink-400'
                                    : ''
                            }`}
                          >
                            {cell ? cell.day : ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="hint mt-1">
                  The highlighted day is your selected date. Weekend days are
                  dimmed.
                </p>
              </div>

              {shift && (
                <div className="border-2 border-ink bg-accent-blue p-3">
                  <div className="font-mono text-lg font-bold">{shift.date}</div>
                  <div className="text-sm">
                    {shift.monthLabel} — {shift.weekday}
                  </div>
                </div>
              )}

              <CopyButton
                value={`${result.data.label}: ${result.data.total} days, ${result.data.firstWeekday} to ${result.data.lastWeekday}`}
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
