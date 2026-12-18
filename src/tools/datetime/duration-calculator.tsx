import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatDateTime, toDateTimeInputValue } from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

const MS_PER_SECOND = 1000
const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 3_600_000
const MS_PER_DAY = 86_400_000

/**
 * Duration Calculator — the elapsed time between two moments, broken down
 * into days, hours, minutes and seconds.
 */
export default function DurationCalculatorTool(_props: ToolComponentProps) {
  const now = new Date()
  const [start, setStart] = useState<string>(toDateTimeInputValue(now))
  const [end, setEnd] = useState<string>(
    toDateTimeInputValue(new Date(now.getTime() + 90 * 60_000)),
  )

  const result = useMemo(() => {
    const from = new Date(start)
    const to = new Date(end)
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return { error: 'Enter two valid dates and times.', data: null }
    }
    const raw = to.getTime() - from.getTime()
    const ms = Math.abs(raw)
    const days = Math.floor(ms / MS_PER_DAY)
    const hours = Math.floor((ms % MS_PER_DAY) / MS_PER_HOUR)
    const minutes = Math.floor((ms % MS_PER_HOUR) / MS_PER_MINUTE)
    const seconds = Math.floor((ms % MS_PER_MINUTE) / MS_PER_SECOND)
    const totalSeconds = Math.floor(ms / MS_PER_SECOND)

    return {
      error: null,
      data: {
        days,
        hours,
        minutes,
        seconds,
        totalSeconds,
        milliseconds: ms % 1000,
        sign: raw < 0 ? 'negative' : 'positive',
        startLabel: formatDateTime(from),
        endLabel: formatDateTime(to),
        weeks: Math.floor(days / 7),
        leftoverDays: days % 7,
      },
    }
  }, [end, start])

  const swap = () => {
    setStart(end)
    setEnd(start)
  }

  return (
    <ToolShell
      inputTitle="Moments"
      outputTitle="Duration"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="dur-start">
              From
            </label>
            <input
              id="dur-start"
              type="datetime-local"
              className="input font-mono"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="dur-end">
              To
            </label>
            <input
              id="dur-end"
              type="datetime-local"
              className="input font-mono"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={swap} aria-label="Swap the two dates">
              Swap
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const current = new Date()
                setStart(toDateTimeInputValue(current))
                setEnd(toDateTimeInputValue(new Date(current.getTime() + 90 * 60_000)))
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Cannot measure the duration"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setStart(toDateTimeInputValue(new Date()))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Total days"
                  tone="yellow"
                  value={result.data.days}
                  hint={`${result.data.weeks} weeks and ${result.data.leftoverDays} days`}
                />
                <StatBox
                  label="Hours"
                  tone="mint"
                  value={result.data.hours}
                  hint={`of the leftover day`}
                />
                <StatBox label="Minutes" value={result.data.minutes} />
                <StatBox label="Seconds" tone="coral" value={result.data.seconds} />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Total seconds"
                  value={result.data.totalSeconds.toLocaleString('en-US')}
                />
                <StatBox
                  label="Milliseconds"
                  value={result.data.milliseconds}
                />
                <StatBox
                  label="Direction"
                  value={result.data.sign === 'negative' ? 'To → From' : 'From → To'}
                  hint={`${result.data.startLabel} → ${result.data.endLabel}`}
                />
                <StatBox
                  label="Total hours"
                  value={(result.data.totalSeconds / 3600).toFixed(2)}
                />
              </StatRow>

              <CopyButton
                value={`${result.data.startLabel} → ${result.data.endLabel}\n${result.data.days}d ${result.data.hours}h ${result.data.minutes}m ${result.data.seconds}s\n${result.data.totalSeconds} seconds total`}
                label="Copy duration"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
