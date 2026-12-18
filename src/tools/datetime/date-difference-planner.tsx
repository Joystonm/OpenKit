import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  addBusinessDays,
  addDaysTo,
  addMonthsTo,
  formatDate,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import { parseNumber } from '../utilities/format'
import type { ToolComponentProps } from '@/types/tool'

type Unit = 'days' | 'weeks' | 'months' | 'years' | 'businessDays'
type Direction = 'forward' | 'backward'

const UNIT_LABELS: Record<Unit, string> = {
  days: 'Days',
  weeks: 'Weeks',
  months: 'Months',
  years: 'Years',
  businessDays: 'Business days (Mon–Fri)',
}

/**
 * Date Difference Planner — moves a date forwards or backwards by days,
 * weeks, months, years or working days.
 */
export default function DateDifferencePlannerTool(_props: ToolComponentProps) {
  const today = new Date()
  const [base, setBase] = useState<string>(toDateInputValue(today))
  const [amount, setAmount] = useState<string>('10')
  const [unit, setUnit] = useState<Unit>('days')
  const [direction, setDirection] = useState<Direction>('forward')

  const result = useMemo(() => {
    const start = parseDateInput(base)
    if (!start) return { error: 'Enter a valid start date.', data: null }
    const value = parseNumber(amount)
    if (value === null) return { error: 'Enter a valid amount.', data: null }
    const count = Math.trunc(value)

    const sign = direction === 'forward' ? 1 : -1
    let result: Date
    switch (unit) {
      case 'days':
        result = addDaysTo(start, sign * count)
        break
      case 'weeks':
        result = addDaysTo(start, sign * count * 7)
        break
      case 'months':
        result = addMonthsTo(start, sign * count)
        break
      case 'years':
        result = addMonthsTo(start, sign * count * 12)
        break
      case 'businessDays':
        result = addBusinessDays(start, sign * count)
        break
      default:
        result = start
    }

    return {
      error: null,
      data: {
        result,
        start: formatDate(start),
        end: formatDate(result),
        weekday: weekdayName(result),
        amount: count,
        unit,
        direction,
      },
    }
  }, [amount, base, direction, unit])

  return (
    <ToolShell
      inputTitle="Plan"
      outputTitle="Result"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="dp-base">
              Starting date
            </label>
            <input
              id="dp-base"
              type="date"
              className="input"
              value={base}
              onChange={(e) => setBase(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="dp-unit">
              Unit
            </label>
            <select
              id="dp-unit"
              className="select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
            >
              {(Object.keys(UNIT_LABELS) as Unit[]).map((key) => (
                <option key={key} value={key}>
                  {UNIT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="dp-amount">
              How many
            </label>
            <input
              id="dp-amount"
              className="input font-mono"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="dp-direction">
              Direction
            </label>
            <select
              id="dp-direction"
              className="select"
              value={direction}
              onChange={(e) => setDirection(e.target.value as Direction)}
            >
              <option value="forward">Forward (add)</option>
              <option value="backward">Backward (subtract)</option>
            </select>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setBase(toDateInputValue(today))
              setAmount('10')
              setUnit('days')
              setDirection('forward')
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
              title="Cannot plan the date"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setBase(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Result date"
                  tone="yellow"
                  value={result.data.end}
                  hint={result.data.weekday}
                />
                <StatBox label="Starting date" value={result.data.start} />
                <StatBox
                  label="Move"
                  tone="mint"
                  value={`${result.data.direction === 'forward' ? '+' : '−'}${Math.abs(
                    result.data.amount,
                  )} ${UNIT_LABELS[result.data.unit].toLowerCase()}`}
                />
                <StatBox
                  label="Weekday"
                  tone="coral"
                  value={result.data.weekday}
                />
              </StatRow>

              <CopyButton
                value={`${result.data.start} ${result.data.direction} ${Math.abs(
                  result.data.amount,
                )} ${UNIT_LABELS[result.data.unit].toLowerCase()} = ${result.data.end} (${result.data.weekday})`}
                label="Copy plan"
                size="sm"
              />

              <p className="hint">
                Month and year steps keep the day of the month and fall back to
                the last day of a shorter month — 31 January plus one month is
                28 or 29 February. Business days skip Saturdays and Sundays.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
