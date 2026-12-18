import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  buildCronExpression,
  describeFrequency,
  explainCron,
  formatRunTime,
  nextRunTimes,
} from './cron'

type MinuteMode = 'every' | 'interval' | 'list'
type HourMode = 'every' | 'interval' | 'list'

/**
 * Cron Builder — assembles a five-field cron expression from pickers and
 * explains what it will do, with the next run times computed locally.
 */
export default function CronBuilderTool(_props: ToolComponentProps) {
  const [minuteMode, setMinuteMode] = useState<MinuteMode>('every')
  const [minuteInterval, setMinuteInterval] = useState('15')
  const [minuteList, setMinuteList] = useState('0,30')

  const [hourMode, setHourMode] = useState<HourMode>('every')
  const [hourInterval, setHourInterval] = useState('2')
  const [hourList, setHourList] = useState('9,17')

  const [dayOfMonth, setDayOfMonth] = useState('*')
  const [months, setMonths] = useState<number[]>([])
  const [weekdays, setWeekdays] = useState<number[]>([])

  const expression = useMemo(() => {
    const minute =
      minuteMode === 'every' ? '*' : minuteMode === 'interval' ? `*/${minuteInterval}` : minuteList
    const hour =
      hourMode === 'every' ? '*' : hourMode === 'interval' ? `*/${hourInterval}` : hourList
    const month = months.length === 0 ? '*' : months.join(',')
    const dayOfWeek = weekdays.length === 0 ? '*' : weekdays.join(',')

    return buildCronExpression({
      minute,
      hour,
      dayOfMonth,
      month,
      dayOfWeek,
    })
  }, [
    minuteMode,
    minuteInterval,
    minuteList,
    hourMode,
    hourInterval,
    hourList,
    dayOfMonth,
    months,
    weekdays,
  ])

  const explanations = useMemo(() => {
    try {
      return explainCron(expression)
    } catch {
      return []
    }
  }, [expression])

  const runs = useMemo(() => {
    try {
      return { times: nextRunTimes(expression, new Date(), 5), error: null as string | null }
    } catch (error) {
      return {
        times: [] as Date[],
        error: error instanceof Error ? error.message : 'The schedule could not be parsed.',
      }
    }
  }, [expression])

  const frequency = useMemo(() => {
    try {
      return describeFrequency(expression)
    } catch {
      return ''
    }
  }, [expression])

  const toggle = (list: number[], value: number) =>
    list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value]

  return (
    <ToolShell
      inputTitle="Schedule"
      outputTitle="Cron expression"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Minute
            </legend>
            <div className="flex flex-col gap-2">
              <div>
                <label className="label" htmlFor="dev-cron-minute-mode">
                  Every
                </label>
                <select
                  id="dev-cron-minute-mode"
                  className="select"
                  value={minuteMode}
                  onChange={(event) => setMinuteMode(event.target.value as MinuteMode)}
                >
                  <option value="every">Every minute (*)</option>
                  <option value="interval">Every N minutes (*/N)</option>
                  <option value="list">Specific minutes</option>
                </select>
              </div>
              {minuteMode === 'interval' && (
                <div>
                  <label className="label" htmlFor="dev-cron-minute-interval">
                    Interval (minutes)
                  </label>
                  <input
                    id="dev-cron-minute-interval"
                    className="input font-mono"
                    inputMode="numeric"
                    value={minuteInterval}
                    onChange={(event) => setMinuteInterval(event.target.value)}
                  />
                </div>
              )}
              {minuteMode === 'list' && (
                <div>
                  <label className="label" htmlFor="dev-cron-minute-list">
                    Minutes (0–59, comma separated)
                  </label>
                  <input
                    id="dev-cron-minute-list"
                    className="input font-mono"
                    value={minuteList}
                    onChange={(event) => setMinuteList(event.target.value)}
                    placeholder="0,30"
                  />
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Hour
            </legend>
            <div className="flex flex-col gap-2">
              <div>
                <label className="label" htmlFor="dev-cron-hour-mode">
                  Every
                </label>
                <select
                  id="dev-cron-hour-mode"
                  className="select"
                  value={hourMode}
                  onChange={(event) => setHourMode(event.target.value as HourMode)}
                >
                  <option value="every">Every hour (*)</option>
                  <option value="interval">Every N hours (*/N)</option>
                  <option value="list">Specific hours</option>
                </select>
              </div>
              {hourMode === 'interval' && (
                <div>
                  <label className="label" htmlFor="dev-cron-hour-interval">
                    Interval (hours)
                  </label>
                  <input
                    id="dev-cron-hour-interval"
                    className="input font-mono"
                    inputMode="numeric"
                    value={hourInterval}
                    onChange={(event) => setHourInterval(event.target.value)}
                  />
                </div>
              )}
              {hourMode === 'list' && (
                <div>
                  <label className="label" htmlFor="dev-cron-hour-list">
                    Hours (0–23, comma separated)
                  </label>
                  <input
                    id="dev-cron-hour-list"
                    className="input font-mono"
                    value={hourList}
                    onChange={(event) => setHourList(event.target.value)}
                    placeholder="9,17"
                  />
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Day of month
            </legend>
            <label className="label" htmlFor="dev-cron-dom">
              Day
            </label>
            <select
              id="dev-cron-dom"
              className="select"
              value={dayOfMonth}
              onChange={(event) => setDayOfMonth(event.target.value)}
            >
              <option value="*">Every day (*)</option>
              {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
                <option key={day} value={day}>
                  Day {day}
                </option>
              ))}
            </select>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Month
            </legend>
            <p className="hint mb-2">Leave every box unchecked to run in all months.</p>
            <div className="flex flex-wrap gap-2">
              {MONTH_NAMES.map((name, index) => (
                <label
                  key={name}
                  htmlFor={`dev-cron-month-${index + 1}`}
                  className="flex items-center gap-1.5 border-2 border-ink-200 px-2 py-1 text-xs"
                >
                  <input
                    id={`dev-cron-month-${index + 1}`}
                    type="checkbox"
                    checked={months.includes(index + 1)}
                    onChange={() => setMonths((current) => toggle(current, index + 1))}
                  />
                  {name.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Day of week
            </legend>
            <p className="hint mb-2">
              Leave every box unchecked to run every day. 0 is Sunday.
            </p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_NAMES.map((name, index) => (
                <label
                  key={name}
                  htmlFor={`dev-cron-weekday-${index}`}
                  className="flex items-center gap-1.5 border-2 border-ink-200 px-2 py-1 text-xs"
                >
                  <input
                    id={`dev-cron-weekday-${index}`}
                    type="checkbox"
                    checked={weekdays.includes(index)}
                    onChange={() => setWeekdays((current) => toggle(current, index))}
                  />
                  {name.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>

          <Button
            variant="ghost"
            onClick={() => {
              setMinuteMode('every')
              setMinuteInterval('15')
              setMinuteList('0,30')
              setHourMode('every')
              setHourInterval('2')
              setHourList('9,17')
              setDayOfMonth('*')
              setMonths([])
              setWeekdays([])
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
          <div className="border-2 border-ink bg-accent-mint px-3 py-2">
            <code className="font-mono text-lg font-bold break-all">{expression}</code>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={expression} label="Copy expression" size="sm" />
            <CopyButton
              value={explanations.map((entry) => `${entry.field}: ${entry.meaning}`).join('\n')}
              label="Copy explanation"
              size="sm"
            />
          </div>

          {frequency && <p className="text-sm text-ink-600">{frequency}</p>}

          {runs.error ? (
            <ErrorState title="Check the fields" message={runs.error} />
          ) : (
            <>
              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  What each field means
                </h3>
                <ul className="flex flex-col gap-2">
                  {explanations.map((entry) => (
                    <li key={entry.field} className="border-2 border-ink-200 bg-card px-3 py-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-xs font-bold uppercase tracking-wide">
                          {entry.field}
                        </span>
                        <code className="font-mono text-xs">{entry.value}</code>
                      </div>
                      <p className="mt-1 text-sm text-ink-600">{entry.meaning}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Next run times
                </h3>
                {runs.times.length === 0 ? (
                  <p className="text-sm text-ink-400">
                    This schedule has no upcoming runs in the next five years.
                  </p>
                ) : (
                  <ol className="flex flex-col gap-1">
                    {runs.times.map((time) => (
                      <li key={time.toISOString()} className="font-mono text-sm">
                        {formatRunTime(time)}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
