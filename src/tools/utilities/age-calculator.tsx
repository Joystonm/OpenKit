import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  ageParts,
  daysInMonth,
  formatDate,
  parseDateInput,
  weekdayName,
  toDateInputValue,
} from '../datetime/date-utils'
import { formatGrouped } from './format'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Age Calculator — turns a date of birth into an exact age, the time lived so
 * far and a countdown to the next birthday.
 */
export default function AgeCalculatorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [dob, setDob] = useState<string>(toDateInputValue(today))
  const [reference, setReference] = useState<string>(toDateInputValue(today))

  const result = useMemo(() => {
    const birth = parseDateInput(dob)
    if (!birth) {
      return { error: 'Enter a valid date of birth in YYYY-MM-DD format.', data: null }
    }
    const target = parseDateInput(reference) ?? today
    if (target.getTime() < birth.getTime()) {
      return {
        error: 'The reference date is before the date of birth.',
        data: null,
      }
    }

    const age = ageParts(birth, target)
    const totalDays = Math.floor(
      (Date.UTC(target.getFullYear(), target.getMonth(), target.getDate()) -
        Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate())) /
        MS_PER_DAY,
    )
    const totalMs = target.getTime() - birth.getTime()

    // Next birthday: this year's date, or the same date next year. The day of
    // the month is clamped to the last day of a shorter month, which is the
    // same rule the exact age uses — so a 29 February birthday falls on 28
    // February in a common year instead of drifting to 1 March.
    const birthMonth = birth.getMonth()
    const birthDay = birth.getDate()
    const thisYear = new Date(
      target.getFullYear(),
      birthMonth,
      Math.min(birthDay, daysInMonth(target.getFullYear(), birthMonth)),
    )
    const nextBirthday =
      thisYear.getTime() >= target.getTime()
        ? thisYear
        : new Date(
            target.getFullYear() + 1,
            birthMonth,
            Math.min(birthDay, daysInMonth(target.getFullYear() + 1, birthMonth)),
          )
    const daysToBirthday = Math.round(
      (Date.UTC(nextBirthday.getFullYear(), nextBirthday.getMonth(), nextBirthday.getDate()) -
        Date.UTC(target.getFullYear(), target.getMonth(), target.getDate())) /
        MS_PER_DAY,
    )
    const turns =
      nextBirthday.getFullYear() - birth.getFullYear()

    return {
      error: null,
      data: {
        age,
        totalDays,
        totalWeeks: Math.floor(totalDays / 7),
        leftoverDays: totalDays % 7,
        totalHours: Math.floor(totalMs / MS_PER_HOUR),
        totalMinutes: Math.floor(totalMs / MS_PER_MINUTE),
        totalSeconds: Math.floor(totalMs / 1000),
        bornWeekday: weekdayName(birth),
        bornDate: formatDate(birth),
        nextBirthday: formatDate(nextBirthday),
        nextBirthdayWeekday: weekdayName(nextBirthday),
        daysToBirthday,
        turns,
        referenceDate: formatDate(target),
      },
    }
  }, [dob, reference])

  return (
    <ToolShell
      inputTitle="Date of birth"
      outputTitle="Age"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="ac-dob">
              Date of birth
            </label>
            <input
              id="ac-dob"
              type="date"
              className="input"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
            <p className="hint mt-1">
              The day you were born decides which day counts as your birthday in
              leap years.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="ac-ref">
              Age as of
            </label>
            <input
              id="ac-ref"
              type="date"
              className="input"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setDob(toDateInputValue(today))
              setReference(toDateInputValue(today))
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
              message={result.error ?? 'Unable to calculate the age.'}
              onRetry={() => setDob(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Exact age"
                  tone="yellow"
                  value={`${result.data.age.years} years`}
                  hint={`${result.data.age.months} months, ${result.data.age.days} days`}
                />
                <StatBox
                  label="Total days lived"
                  tone="mint"
                  value={formatGrouped(result.data.totalDays)}
                  hint={`${formatGrouped(result.data.totalWeeks)} weeks and ${result.data.leftoverDays} days`}
                />
                <StatBox
                  label="Total hours lived"
                  value={formatGrouped(result.data.totalHours)}
                  hint={`${formatGrouped(result.data.totalMinutes)} minutes`}
                />
                <StatBox
                  label="Total seconds lived"
                  value={formatGrouped(result.data.totalSeconds)}
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Born on a"
                  value={result.data.bornWeekday}
                  hint={result.data.bornDate}
                />
                <StatBox
                  label="Next birthday"
                  tone="coral"
                  value={result.data.nextBirthday}
                  hint={`${result.data.nextBirthdayWeekday} — ${result.data.turns} years old`}
                />
                <StatBox
                  label="Days to birthday"
                  value={formatGrouped(result.data.daysToBirthday)}
                  hint={`Measured from ${result.data.referenceDate}`}
                />
                <StatBox
                  label="Age as of"
                  value={result.data.referenceDate}
                />
              </StatRow>
            </>
          )}
        </div>
      }
    />
  )
}
