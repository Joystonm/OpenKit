import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  dateFromJulianDayNumber,
  formatDate,
  julianDayNumber,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import { parseNumber } from '../utilities/format'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Julian Date Converter — converts a Gregorian date to a Julian Day Number and
 * back again.
 */
export default function JulianDateConverterTool(_props: ToolComponentProps) {
  const today = new Date()
  const [value, setValue] = useState<string>(toDateInputValue(today))
  const [jdnInput, setJdnInput] = useState<string>('')

  const result = useMemo(() => {
    const date = parseDateInput(value)
    if (!date) return { error: 'Enter a valid date.', data: null }

    const jd = julianDayNumber(date)
    const jdn = Math.floor(jd + 0.5)
    const mjd = jd - 2_400_000.5

    return {
      error: null,
      data: {
        date: formatDate(date),
        weekday: weekdayName(date),
        jd,
        jdn,
        mjd,
        epochDay: Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000),
      },
    }
  }, [value])

  const lookup = useMemo(() => {
    const parsed = parseNumber(jdnInput)
    if (parsed === null) return null
    if (parsed < 0) return { error: 'Julian Day Numbers are positive numbers.' }
    const date = dateFromJulianDayNumber(parsed)
    if (Number.isNaN(date.getTime())) {
      return { error: 'That is not a Julian Day Number.' }
    }
    return {
      error: null,
      date: formatDate(date),
      weekday: weekdayName(date),
      jdn: Math.floor(parsed),
    }
  }, [jdnInput])

  return (
    <ToolShell
      inputTitle="Date"
      outputTitle="Julian day"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="jd-date">
              Gregorian date
            </label>
            <input
              id="jd-date"
              type="date"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>

          <div className="border-2 border-ink-200 p-3">
            <label className="label" htmlFor="jd-input">
              Find the date for a Julian Day Number
            </label>
            <input
              id="jd-input"
              className="input font-mono"
              inputMode="numeric"
              value={jdnInput}
              onChange={(e) => setJdnInput(e.target.value)}
              placeholder="2451545"
            />
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setValue(toDateInputValue(today))
              setJdnInput('')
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
                  label="Julian Day Number"
                  tone="yellow"
                  value={result.data.jdn}
                  hint="Integer day number"
                />
                <StatBox
                  label="Julian Date"
                  tone="mint"
                  value={result.data.jd.toFixed(5)}
                  hint="Midnight UTC on that day"
                />
                <StatBox
                  label="Modified JD"
                  tone="coral"
                  value={result.data.mjd.toFixed(5)}
                  hint="Julian Date − 2400000.5"
                />
                <StatBox
                  label="Unix epoch day"
                  value={result.data.epochDay}
                  hint="Days since 1970-01-01"
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Gregorian date"
                  value={result.data.date}
                  hint={result.data.weekday}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Reverse lookup
                </h3>
                {lookup === null ? (
                  <p className="hint">Enter a Julian Day Number above.</p>
                ) : lookup.error ? (
                  <p className="hint">{lookup.error}</p>
                ) : (
                  <div className="border-2 border-ink bg-accent-yellow p-3">
                    <div className="font-mono text-lg font-bold">{lookup.date}</div>
                    <div className="text-sm">{lookup.weekday}</div>
                  </div>
                )}
              </div>

              <CopyButton
                value={`${result.data.date} = JDN ${result.data.jdn}`}
                label="Copy result"
                size="sm"
              />

              <p className="hint">
                The Julian Day Number counts days from noon on 1 January 4713 BCE
                in the proleptic Julian calendar. The Modified Julian Date starts
                at midnight on 24 November 1858.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
