import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  formatShortDate,
  parseStartDate,
  parseTimelineTasks,
  scheduleProject,
} from './lib-timeline'
import { DataTable, Note, Tag, TextAreaField, TextField } from './ui'

const SAMPLE_TASKS = [
  'Discovery interviews | 4 | Research |',
  'Technical spike | 3 | Research |',
  'Wireframes | 5 | Design | Discovery interviews',
  'Visual design | 8 | Design | Wireframes',
  'Build the API | 10 | Build | Technical spike',
  'Build the frontend | 12 | Build | Visual design',
  'Integration testing | 5 | Test | Build the API, Build the frontend',
  'Launch | 2 | Test | Integration testing',
].join('\n')

/**
 * Build a project timeline from tasks, durations and dependencies.
 *
 * The scheduler runs a forward pass to find the earliest each task can start,
 * a backward pass to find the latest it can start without pushing the end
 * date, and reports the tasks with no slack as the critical path.
 */
export default function ProjectTimelineBuilder({ tool }: ToolComponentProps) {
  void tool

  const [tasksText, setTasksText] = useState(SAMPLE_TASKS)
  const [startText, setStartText] = useState('2026-01-05')

  const parsed = useMemo(() => parseTimelineTasks(tasksText), [tasksText])
  const startDate = useMemo(() => parseStartDate(startText), [startText])

  const schedule = useMemo(() => {
    if (!startDate) return null
    return scheduleProject(parsed.tasks, startDate)
  }, [parsed.tasks, startDate])

  const plainText = useMemo(() => {
    if (!schedule) return ''
    const lines = [
      `Project start: ${formatShortDate(schedule.startDate)}`,
      `Project end: ${formatShortDate(schedule.endDate)} (${schedule.duration} working days)`,
      '',
      'CRITICAL PATH',
      ...schedule.criticalPath.map((name) => `- ${name}`),
      '',
      'TASKS',
      ...schedule.tasks.map(
        (task) =>
          `- ${task.name} | ${formatShortDate(task.startDate)} → ${formatShortDate(task.endDate)} | ${task.days}d | slack ${task.slack}${task.critical ? ' | CRITICAL' : ''}`,
      ),
      '',
      'PHASES',
      ...schedule.phases.map(
        (phase) =>
          `- ${phase.name}: ${formatShortDate(phase.startDate)} → ${formatShortDate(phase.endDate)} (${phase.days} days)`,
      ),
    ]
    return lines.join('\n')
  }, [schedule])

  const reset = () => {
    setTasksText('')
    setStartText('2026-01-05')
  }

  return (
    <ToolShell
      inputTitle="Task breakdown"
      outputTitle="Timeline"
      inputAccent="blue"
      outputAccent="coral"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <TextField
            label="Project starts"
            value={startText}
            onChange={setStartText}
            placeholder="2026-01-05"
            hint="Any date the browser understands, but YYYY-MM-DD is safest."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Tasks (task | days | phase | depends on)"
            value={tasksText}
            onChange={setTasksText}
            rows={12}
            placeholder="Wireframes | 5 | Design | Discovery interviews"
            hint="Durations are working days. Dependencies are separated by commas and must match a task name exactly."
          />

          {parsed.invalid.length > 0 && (
            <ErrorState
              title="Some lines could not be read"
              message={parsed.invalid.join(' ')}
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
          {!startDate ? (
            <ErrorState
              title="Check the start date"
              message="The project start date could not be read. Try YYYY-MM-DD."
              onRetry={reset}
            />
          ) : !schedule ? (
            <Note tone="blue">Add some tasks on the left to build a timeline.</Note>
          ) : (
            <>
              <StatRow>
                <StatBox label="Length" value={schedule.duration} tone="yellow" hint="working days" />
                <StatBox label="Tasks" value={schedule.tasks.length} tone="blue" />
                <StatBox label="Critical path" value={schedule.criticalPath.length} tone="coral" hint="tasks" />
                <StatBox label="Phases" value={schedule.phases.length} tone="mint" />
              </StatRow>

              <div className="flex flex-wrap gap-2 text-[13px]">
                <span className="border-2 border-ink bg-card px-2 py-1">
                  <span className="text-ink-600">Starts</span>{' '}
                  <strong>{formatShortDate(schedule.startDate)}</strong>
                </span>
                <span className="border-2 border-ink bg-card px-2 py-1">
                  <span className="text-ink-600">Ends</span>{' '}
                  <strong>{formatShortDate(schedule.endDate)}</strong>
                </span>
              </div>

              {schedule.hasCycle && (
                <ErrorState
                  title="The dependencies contain a loop"
                  message="Some tasks depend on each other, so no start date can be worked out for them. Fix the dependencies and try again."
                />
              )}

              {schedule.warnings.map((warning) => (
                <Note key={warning} tone="yellow">
                  {warning}
                </Note>
              ))}

              {schedule.tasks.length === 0 ? (
                <Note tone="blue">
                  Add tasks with a duration in days to see dates, phases and the critical path.
                </Note>
              ) : (
                <>
                  <section className="min-w-0">
                    <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                      Critical path <Tag tone="coral">{schedule.criticalPath.length}</Tag>
                    </h3>
                    <p className="hint mt-0.5">
                      These tasks have no slack. If any of them slips by a day, the whole project slips
                      by a day.
                    </p>
                    <ol className="mt-1 flex flex-col gap-1">
                      {schedule.tasks
                        .filter((task) => task.critical)
                        .sort((a, b) => a.earliestStart - b.earliestStart)
                        .map((task) => (
                          <li
                            key={task.name}
                            className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-accent-coral/30 px-3 py-2 text-[13px]"
                          >
                            <span className="break-words">{task.name}</span>
                            <span className="font-mono text-[11px] text-ink-600">
                              {formatShortDate(task.startDate)} → {formatShortDate(task.endDate)}
                            </span>
                          </li>
                        ))}
                    </ol>
                  </section>

                  {schedule.phases.length > 0 && (
                    <section className="min-w-0">
                      <h3 className="font-display text-sm font-bold">Phases</h3>
                      <DataTable
                        head={['Phase', 'Start', 'End', 'Days', 'Tasks']}
                        rows={schedule.phases.map((phase) => [
                          phase.name,
                          formatShortDate(phase.startDate),
                          formatShortDate(phase.endDate),
                          phase.days,
                          phase.tasks.length,
                        ])}
                        align={['left', 'left', 'left', 'right', 'right']}
                      />
                    </section>
                  )}

                  <section className="min-w-0">
                    <h3 className="font-display text-sm font-bold">All tasks</h3>
                    <DataTable
                      head={['Task', 'Start', 'End', 'Days', 'Slack', 'Critical']}
                      rows={schedule.tasks.map((task) => [
                        task.name,
                        formatShortDate(task.startDate),
                        formatShortDate(task.endDate),
                        task.days,
                        task.slack,
                        task.critical ? 'yes' : 'no',
                      ])}
                      align={['left', 'left', 'left', 'right', 'right', 'left']}
                    />
                  </section>

                  <div className="flex flex-wrap gap-2">
                    <CopyButton value={plainText} label="Copy timeline" size="sm" />
                    <DownloadButton value={plainText} filename="project-timeline.txt" label="Download" size="sm" />
                  </div>

                  <p className="hint">
                    Dates come from a forward and backward pass over your dependencies — computed in this
                    tab, nothing is uploaded.
                  </p>
                </>
              )}
            </>
          )}
        </div>
      }
    />
  )
}
