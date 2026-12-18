import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  listTimeZones,
  partsInZone,
  wallClockToInstant,
  zoneOffsetLabel,
  zoneOffsetMs,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Weekday of a calendar date given as year / month / day parts. */
function weekdayOfParts(year: number, month: number, day: number): string {
  return WEEKDAY_NAMES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/**
 * Time Zone Converter — takes a wall-clock time in one IANA zone and shows the
 * matching wall-clock time in another.
 */
export default function TimeZoneConverterTool(_props: ToolComponentProps) {
  const zones = useMemo(() => {
    const list = listTimeZones()
    return list.includes('UTC') ? list : ['UTC', ...list]
  }, [])

  const [zoneA, setZoneA] = useState<string>(localZone())
  const [zoneB, setZoneB] = useState<string>('UTC')
  const [date, setDate] = useState<string>(() => {
    const now = new Date()
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  })
  const [time, setTime] = useState<string>(() => {
    const now = new Date()
    return `${pad(now.getHours())}:${pad(now.getMinutes())}`
  })

  const result = useMemo(() => {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim())
    const timeMatch = /^(\d{1,2}):(\d{2})/.exec(time.trim())
    if (!dateMatch) return { error: 'Enter a valid date.', data: null }
    if (!timeMatch) return { error: 'Enter a valid time as HH:MM.', data: null }

    const year = Number(dateMatch[1])
    const month = Number(dateMatch[2])
    const day = Number(dateMatch[3])
    const hour = Number(timeMatch[1])
    const minute = Number(timeMatch[2])

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
      return { error: 'That date or time is out of range.', data: null }
    }

    const wall = { year, month, day, hour, minute }
    const instant = wallClockToInstant(wall, zoneA)
    const sourceParts = partsInZone(instant, zoneA)
    const gap =
      sourceParts.hour !== hour || sourceParts.minute !== minute

    const targetParts = partsInZone(instant, zoneB)
    const targetDate = `${targetParts.year}-${pad(targetParts.month)}-${pad(
      targetParts.day,
    )}`
    const targetTime = `${pad(targetParts.hour)}:${pad(targetParts.minute)}`
    const sourceDate = `${sourceParts.year}-${pad(sourceParts.month)}-${pad(
      sourceParts.day,
    )}`
    const sourceTime = `${pad(sourceParts.hour)}:${pad(sourceParts.minute)}`

    const diffMinutes = Math.round(
      (zoneOffsetMs(instant, zoneB) - zoneOffsetMs(instant, zoneA)) / 60_000,
    )
    const ahead = diffMinutes >= 0

    return {
      error: null,
      data: {
        instant,
        sourceDate,
        sourceTime,
        sourceWeekday: weekdayOfParts(
          sourceParts.year,
          sourceParts.month,
          sourceParts.day,
        ),
        targetDate,
        targetTime,
        targetWeekday: weekdayOfParts(
          targetParts.year,
          targetParts.month,
          targetParts.day,
        ),
        targetMonth: MONTH_NAMES[targetParts.month - 1],
        sourceOffset: zoneOffsetLabel(instant, zoneA),
        targetOffset: zoneOffsetLabel(instant, zoneB),
        diffMinutes,
        diffLabel:
          diffMinutes === 0
            ? 'Same time in both zones'
            : `${zoneB} is ${Math.abs(diffMinutes)} minutes ${ahead ? 'ahead of' : 'behind'} ${zoneA}`,
        utc: `${instant.toISOString().slice(0, 19).replace('T', ' ')} UTC`,
        epoch: instant.getTime(),
        gap,
      },
    }
  }, [date, time, zoneA, zoneB])

  return (
    <ToolShell
      inputTitle="Time"
      outputTitle="Converted"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="tz-date">
              Date
            </label>
            <input
              id="tz-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="tz-time">
              Time
            </label>
            <input
              id="tz-time"
              type="time"
              className="input"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="tz-zone-a">
              From time zone
            </label>
            <select
              id="tz-zone-a"
              className="select"
              value={zoneA}
              onChange={(e) => setZoneA(e.target.value)}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="tz-zone-b">
              To time zone
            </label>
            <select
              id="tz-zone-b"
              className="select"
              value={zoneB}
              onChange={(e) => setZoneB(e.target.value)}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              const now = new Date()
              setZoneA(localZone())
              setZoneB('UTC')
              setDate(
                `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
              )
              setTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`)
            }}
          >
            Reset to now
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Check the time"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setTime('12:00')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label={`${zoneA} time`}
                  tone="yellow"
                  value={`${result.data.sourceTime}`}
                  hint={`${result.data.sourceDate} — ${result.data.sourceOffset}`}
                />
                <StatBox
                  label={`${zoneB} time`}
                  tone="mint"
                  value={`${result.data.targetTime}`}
                  hint={`${result.data.targetDate} — ${result.data.targetOffset}`}
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Target weekday"
                  tone="coral"
                  value={result.data.targetWeekday}
                  hint={result.data.targetMonth}
                />
                <StatBox
                  label="UTC instant"
                  value={result.data.utc}
                  hint={`Epoch ${result.data.epoch}`}
                />
              </StatRow>

              <p className="hint">{result.data.diffLabel}</p>

              {result.data.gap && (
                <p className="hint">
                  That local time does not exist in {zoneA} — the clocks jumped
                  forward over it. The converted time uses the moment the
                  transition happened.
                </p>
              )}

              <CopyButton
                value={`${result.data.sourceDate} ${result.data.sourceTime} ${zoneA} (${result.data.sourceOffset}) = ${result.data.targetDate} ${result.data.targetTime} ${zoneB} (${result.data.targetOffset})`}
                label="Copy conversion"
                size="sm"
              />
            </>
          )}
        </div>
      }
    />
  )
}
