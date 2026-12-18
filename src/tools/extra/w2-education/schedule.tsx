import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { buildSchedule, formatClock, formatDate, parseClock, parseIsoDate, weekdayName } from './lib'
import { DataTable, Field, Note, Tag } from './ui'

const DAY_OPTIONS = [
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
  { value: '0', label: 'Sunday' },
]

/**
 * Course schedule planner.
 *
 * Turns a start date, session length, break length and number of sessions
 * into a dated timetable with time slots broken into work and break blocks.
 */
export default function CourseSchedulePlanner({ tool }: ToolComponentProps) {
  const [startDate, setStartDate] = useState('2026-01-12')
  const [startTime, setStartTime] = useState('09:00')
  const [sessionMinutes, setSessionMinutes] = useState('90')
  const [breakMinutes, setBreakMinutes] = useState('10')
  const [focusMinutes, setFocusMinutes] = useState('45')
  const [sessionCount, setSessionCount] = useState('8')
  const [days, setDays] = useState<string[]>(['1', '3'])

  const result = useMemo(() => {
    const start = parseIsoDate(startDate)
    if (!start) {
      return { ok: false as const, error: 'Enter the start date as YYYY-MM-DD.' }
    }
    const clock = parseClock(startTime)
    if (clock === null) {
      return { ok: false as const, error: 'Enter the start time as HH:MM.' }
    }
    const session = Number(sessionMinutes)
    const rest = Number(breakMinutes)
    const focus = Number(focusMinutes)
    const count = Number(sessionCount)

    if (!Number.isFinite(session) || session < 5 || session > 600) {
      return { ok: false as const, error: 'Session length must be between 5 and 600 minutes.' }
    }
    if (!Number.isFinite(rest) || rest < 0 || rest > 180) {
      return { ok: false as const, error: 'Break length must be between 0 and 180 minutes.' }
    }
    if (!Number.isFinite(focus) || focus < 5 || focus > 600) {
      return { ok: false as const, error: 'Focus block length must be between 5 and 600 minutes.' }
    }
    if (!Number.isFinite(count) || count < 1 || count > 200) {
      return { ok: false as const, error: 'Choose between 1 and 200 sessions.' }
    }

    const dayNumbers = days.map((day) => Number(day))
    const plan = buildSchedule({
      startDate: start,
      startClock: clock,
      sessionMinutes: session,
      breakMinutes: rest,
      focusMinutes: focus,
      sessionCount: count,
      days: dayNumbers,
    })
    if (plan.error) {
      return { ok: false as const, error: plan.error }
    }

    const hours = plan.contactMinutes / 60
    const first = plan.sessions[0]
    const last = plan.sessions[plan.sessions.length - 1]

    const lines: string[] = [
      `COURSE SCHEDULE — ${plan.sessions.length} sessions`,
      `Total contact time: ${Math.round(hours * 100) / 100} hours`,
      '',
    ]
    for (const session of plan.sessions) {
      lines.push(
        `Session ${session.index} — ${formatDate(session.date)}  ${formatClock(session.start)}–${formatClock(session.end)}`,
      )
      for (const block of session.blocks) {
        lines.push(
          `  ${block.kind === 'break' ? 'Break  ' : 'Work   '} ${formatClock(session.start + block.start)}–${formatClock(
            session.start + block.end,
          )}  (${block.end - block.start} min)`,
        )
      }
      lines.push('')
    }

    return {
      ok: true as const,
      error: null,
      plan,
      hours,
      first,
      last,
      text: lines.join('\n'),
    }
  }, [startDate, startTime, sessionMinutes, breakMinutes, focusMinutes, sessionCount, days])

  const reset = () => {
    setStartDate('2026-01-12')
    setStartTime('09:00')
    setSessionMinutes('90')
    setBreakMinutes('10')
    setFocusMinutes('45')
    setSessionCount('8')
    setDays(['1', '3'])
  }

  const toggleDay = (day: string) => {
    setDays((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day],
    )
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Course"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the timetable will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Course"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Start date"
              value={startDate}
              onChange={setStartDate}
              type="date"
              hint="The first session lands on this day or the next chosen weekday."
            />
            <Field
              label="Start time"
              value={startTime}
              onChange={setStartTime}
              type="time"
              hint="Every session begins at the same time."
            />
            <Field
              label="Session length (minutes)"
              value={sessionMinutes}
              onChange={setSessionMinutes}
              type="number"
              min={5}
              max={600}
            />
            <Field
              label="Break length (minutes)"
              value={breakMinutes}
              onChange={setBreakMinutes}
              type="number"
              min={0}
              max={180}
            />
            <Field
              label="Focus block (minutes)"
              value={focusMinutes}
              onChange={setFocusMinutes}
              type="number"
              min={5}
              max={600}
              hint="Work before each break."
            />
            <Field
              label="Number of sessions"
              value={sessionCount}
              onChange={setSessionCount}
              type="number"
              min={1}
              max={200}
            />
          </div>

          <fieldset className="min-w-0 border-2 border-ink bg-card p-3">
            <legend className="px-2 font-display text-xs font-bold uppercase tracking-wider bg-accent-yellow">
              Session days
            </legend>
            <div className="flex flex-wrap gap-2">
              {DAY_OPTIONS.map((day) => {
                const id = `day-${day.value}`
                const active = days.includes(day.value)
                return (
                  <label
                    key={day.value}
                    htmlFor={id}
                    className={`cursor-pointer border-2 border-ink px-2 py-1 text-[13px] ${
                      active ? 'bg-accent-mint font-bold' : 'bg-paper'
                    }`}
                  >
                    <input
                      id={id}
                      type="checkbox"
                      className="sr-only"
                      checked={active}
                      onChange={() => toggleDay(day.value)}
                    />
                    {day.label}
                  </label>
                )
              })}
            </div>
            <p className="hint mt-1">Sessions cycle through the chosen days in order.</p>
          </fieldset>

          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Sessions" value={result.plan.sessions.length} tone="yellow" />
            <StatBox label="Contact time" value={`${Math.round(result.hours * 100) / 100}h`} tone="mint" />
            <StatBox
              label="Break time"
              value={`${Math.round((result.plan.breakMinutes / 60) * 100) / 100}h`}
              tone="blue"
            />
            <StatBox
              label="Runs to"
              value={result.last ? formatDate(result.last.date) : '—'}
              tone="coral"
              hint={result.first ? `from ${formatDate(result.first.date)}` : undefined}
            />
          </StatRow>

          <Note tone="blue">
            Each session is split into a focus block, then a break, then the rest of the session. The timetable skips
            any weekday you have not ticked, so the dates land on the days you actually teach.
          </Note>

          <div>
            <h3 className="font-display text-sm font-bold">Timetable</h3>
            <div className="mt-1">
              <DataTable
                head={['#', 'Date', 'Time', 'Blocks']}
                align={['right', 'left', 'left', 'left']}
                rows={result.plan.sessions.map((session) => [
                  session.index,
                  formatDate(session.date),
                  `${formatClock(session.start)}–${formatClock(session.end)}`,
                  session.blocks
                    .map(
                      (block) =>
                        `${block.kind === 'break' ? 'break' : 'work'} ${formatClock(
                          session.start + block.start,
                        )}–${formatClock(session.start + block.end)}`,
                    )
                    .join(', '),
                ])}
              />
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">First session in detail</h3>
            {result.first ? (
              <div className="mt-1 border-2 border-ink bg-card p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold">
                    {weekdayName(result.first.date.getDay())} {formatDate(result.first.date)}
                  </span>
                  <Tag tone="yellow">
                    {formatClock(result.first.start)}–{formatClock(result.first.end)}
                  </Tag>
                </div>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {result.first.blocks.map((block, index) => (
                    <li key={index} className="font-mono text-[13px]">
                      <span className={block.kind === 'break' ? 'text-ink-500' : 'font-bold'}>
                        {block.kind === 'break' ? 'Break' : 'Work'}
                      </span>{' '}
                      {formatClock(result.first!.start + block.start)}–
                      {formatClock(result.first!.start + block.end)} ({block.end - block.start} min)
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-1 text-sm text-ink-600">No sessions were scheduled.</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy timetable" size="sm" />
            <DownloadButton value={result.text} filename="course-schedule.txt" label="Download timetable" size="sm" />
          </div>
        </div>
      }
    />
  )
}
