import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  buildDaySchedule,
  formatClock,
  parseBlockTasks,
  parseClock,
  toMinutes,
  type DayBreak,
} from './lib-planning'
import { Note, NumberField, Tag, TextAreaField, TextField } from './ui'

const SAMPLE_TASKS = [
  'Inbox and triage | 30m',
  'Deep work: rewrite the billing page | 2h',
  'Team standup | 15m',
  'Code review | 45m',
  'Write the release notes | 30m',
].join('\n')

/**
 * Lay your tasks out across a working day.
 *
 * Breaks are treated as solid — a task never runs through one. If a task
 * would cross a break it is split in two, and anything that will not fit
 * before the day ends is reported rather than quietly dropped.
 */
export default function TimeBlockPlanner({ tool }: ToolComponentProps) {
  void tool

  const [tasksText, setTasksText] = useState(SAMPLE_TASKS)
  const [dayStart, setDayStart] = useState('09:00')
  const [dayEnd, setDayEnd] = useState('17:00')
  const [breakStart, setBreakStart] = useState('13:00')
  const [breakMinutes, setBreakMinutes] = useState('60')

  const parsedTasks = useMemo(() => parseBlockTasks(tasksText), [tasksText])

  const schedule = useMemo(() => {
    const start = parseClock(dayStart)
    const end = parseClock(dayEnd)
    const lunchStart = parseClock(breakStart)
    const lunch = toMinutes(breakMinutes) ?? 0

    if (start === null || end === null) {
      return { error: 'Working hours need to be times like 09:00.', schedule: null }
    }
    if (end <= start) {
      return { error: 'The end of the day must be after the start.', schedule: null }
    }
    if (lunch < 0) {
      return { error: 'The break length cannot be negative.', schedule: null }
    }

    const breaks: DayBreak[] =
      lunch > 0 && lunchStart !== null
        ? [{ label: 'Break', start: lunchStart, minutes: lunch }]
        : []

    return {
      error: null,
      schedule: buildDaySchedule({
        tasks: parsedTasks.tasks,
        dayStart: start,
        dayEnd: end,
        breaks,
      }),
    }
  }, [parsedTasks.tasks, dayStart, dayEnd, breakStart, breakMinutes])

  const plainText = useMemo(() => {
    if (!schedule.schedule) return ''
    const lines = [
      `Day: ${formatClock(parseClock(dayStart) ?? 0)} – ${formatClock(parseClock(dayEnd) ?? 0)}`,
      '',
      ...schedule.schedule.blocks.map(
        (block) =>
          `${formatClock(block.start)}–${formatClock(block.end)}  ${block.name}${
            block.parts > 1 ? ` (part ${block.part} of ${block.parts})` : ''
          }`,
      ),
    ]
    if (schedule.schedule.unplaced.length > 0) {
      lines.push('', 'DOES NOT FIT:')
      lines.push(...schedule.schedule.unplaced.map((task) => `- ${task.name}`))
    }
    return lines.join('\n')
  }, [schedule.schedule, dayStart, dayEnd])

  const reset = () => {
    setTasksText('')
    setDayStart('09:00')
    setDayEnd('17:00')
    setBreakStart('13:00')
    setBreakMinutes('60')
  }

  const result = schedule.schedule

  return (
    <ToolShell
      inputTitle="Your day"
      outputTitle="Timeline"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField
            label="Day starts"
            value={dayStart}
            onChange={setDayStart}
            placeholder="09:00"
            hint="24-hour clock, HH:MM"
          />
          <TextField
            label="Day ends"
            value={dayEnd}
            onChange={setDayEnd}
            placeholder="17:00"
            hint="24-hour clock, HH:MM"
          />
          <TextField
            label="Break starts"
            value={breakStart}
            onChange={setBreakStart}
            placeholder="13:00"
            hint="24-hour clock, HH:MM"
          />
          <NumberField
            label="Break length (minutes)"
            value={breakMinutes}
            onChange={setBreakMinutes}
            step={5}
            min={0}
            hint="Set to 0 for no break."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Tasks (task | duration)"
            value={tasksText}
            onChange={setTasksText}
            rows={10}
            placeholder="Deep work: rewrite the billing page | 2h"
            hint="Durations can be written as 90m, 2h or a plain number of minutes."
          />

          {parsedTasks.invalid.length > 0 && (
            <ErrorState
              title="Some tasks could not be read"
              message={parsedTasks.invalid.join(' ')}
              onRetry={reset}
            />
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          {schedule.error ? (
            <ErrorState title="Check the times" message={schedule.error} onRetry={reset} />
          ) : !result ? (
            <Note tone="blue">Add a task and a set of working hours to build your timeline.</Note>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Scheduled"
                  value={`${Math.floor(result.scheduledMinutes / 60)}h ${result.scheduledMinutes % 60}m`}
                  tone="mint"
                  hint="of work"
                />
                <StatBox
                  label="Free"
                  value={`${Math.floor(result.freeMinutes / 60)}h ${result.freeMinutes % 60}m`}
                  tone="blue"
                  hint="in the day"
                />
                <StatBox
                  label="Break"
                  value={`${Math.floor(result.breakMinutes / 60)}h ${result.breakMinutes % 60}m`}
                  tone="yellow"
                />
                <StatBox
                  label="Did not fit"
                  value={result.unplaced.length}
                  tone="coral"
                  hint="tasks"
                />
              </StatRow>

              {result.blocks.length === 0 ? (
                <Note tone="blue">
                  Add tasks on the left and they will be placed across your working hours.
                </Note>
              ) : (
                <ol className="flex flex-col gap-1">
                  {result.blocks.map((block) => (
                    <li
                      key={`${block.taskIndex}-${block.part}`}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-accent-mint/30 px-3 py-2 text-[13px]"
                    >
                      <span className="break-words">{block.name}</span>
                      <span className="flex flex-wrap items-center gap-2">
                        {block.parts > 1 && <Tag tone="coral">part {block.part}/{block.parts}</Tag>}
                        <span className="font-mono text-[11px] text-ink-600">
                          {formatClock(block.start)}–{formatClock(block.end)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              {result.unplaced.length > 0 && (
                <Note tone="coral">
                  {result.unplaced.length} task{result.unplaced.length === 1 ? '' : 's'} did not fit
                  before the day ended: {result.unplaced.map((task) => task.name).join(', ')}. Shorten
                  the day&rsquo;s list, start earlier or move one to tomorrow.
                </Note>
              )}

              {result.blocks.some((block) => block.parts > 1) && (
                <Note tone="yellow">
                  A task was split because it would have run through your break. The second part
                  starts when the break ends.
                </Note>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainText} label="Copy timeline" size="sm" />
                <DownloadButton value={plainText} filename="day-timeline.txt" label="Download" size="sm" />
              </div>

              <p className="hint">
                The schedule is calculated in this tab. Nothing is sent anywhere.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
