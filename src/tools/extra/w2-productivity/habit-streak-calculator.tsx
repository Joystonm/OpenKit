import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { computeStreaks, formatHabitDate, MILESTONES, parseHabitLog } from './lib-habit'
import { Meter, Note, Tag, TextAreaField, TextField } from './ui'

function sampleLog(): string {
  const lines: string[] = []
  const today = new Date()
  for (let offset = 27; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset)
    if (offset === 6 || offset === 12) continue
    lines.push(formatHabitDate(date))
  }
  return lines.join('\n')
}

/**
 * Work out streak statistics from a dated log.
 *
 * The log is one date per day you did the habit. The current streak counts
 * back from today — if today has no entry but yesterday does, the streak is
 * still alive, it just has not been extended yet.
 */
export default function HabitStreakCalculator({ tool }: ToolComponentProps) {
  void tool

  const [logText, setLogText] = useState(sampleLog)
  const [todayText, setTodayText] = useState(formatHabitDate(new Date()))

  const parsed = useMemo(() => parseHabitLog(logText), [logText])

  const today = useMemo(() => {
    const trimmed = todayText.trim()
    if (!trimmed) return new Date()
    const { entries } = parseHabitLog(trimmed)
    return entries[0]?.date ?? new Date()
  }, [todayText])

  const report = useMemo(() => computeStreaks(parsed.entries, today), [parsed.entries, today])

  const plainText = useMemo(() => {
    const lines = [
      `Current streak: ${report.currentStreak} day${report.currentStreak === 1 ? '' : 's'}`,
      `Longest streak: ${report.longestStreak} day${report.longestStreak === 1 ? '' : 's'}`,
      `Completion rate: ${report.completionRate.toFixed(1)}% (${report.totalEntries} of ${report.spanDays} days)`,
      `Next milestone: ${report.nextMilestone} — ${report.daysToMilestone} day${report.daysToMilestone === 1 ? '' : 's'} to go`,
    ]
    if (report.currentStreakStart) {
      lines.push(`Current streak started: ${formatHabitDate(report.currentStreakStart)}`)
    }
    if (report.longestStreakStart && report.longestStreakEnd) {
      lines.push(
        `Longest streak ran ${formatHabitDate(report.longestStreakStart)} → ${formatHabitDate(report.longestStreakEnd)}`,
      )
    }
    if (report.projectedMilestoneDate) {
      lines.push(`On this run ${report.nextMilestone} lands on ${formatHabitDate(report.projectedMilestoneDate)}`)
    }
    return lines.join('\n')
  }, [report])

  const reset = () => {
    setLogText('')
    setTodayText(formatHabitDate(new Date()))
  }

  return (
    <ToolShell
      inputTitle="Log"
      outputTitle="Streaks"
      inputAccent="mint"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <TextField
            label="Today is"
            value={todayText}
            onChange={setTodayText}
            placeholder="2026-12-06"
            hint="The reference day for the current streak. YYYY-MM-DD works best."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="One date per day you did the habit"
            value={logText}
            onChange={setLogText}
            rows={12}
            placeholder="2026-12-06"
            hint="Formats understood: 2026-12-06, 6 Dec 2026 and 06/12/2026."
          />

          {parsed.invalid.length > 0 && (
            <ErrorState
              title="Some dates could not be read"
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
              Clear log
            </Button>
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          {report.totalEntries === 0 ? (
            <Note tone="blue">
              Add the dates you did the habit on the left and the streaks are worked out here.
            </Note>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Current streak"
                  value={report.currentStreak}
                  tone="yellow"
                  hint="days in a row"
                />
                <StatBox
                  label="Longest streak"
                  value={report.longestStreak}
                  tone="mint"
                  hint="days in a row"
                />
                <StatBox
                  label="Completion"
                  value={`${report.completionRate.toFixed(0)}%`}
                  tone="blue"
                  hint={`${report.totalEntries} of ${report.spanDays} days`}
                />
                <StatBox
                  label="Next milestone"
                  value={report.nextMilestone}
                  tone="coral"
                  hint={`${report.daysToMilestone} day${report.daysToMilestone === 1 ? '' : 's'} to go`}
                />
              </StatRow>

              <div className="min-w-0">
                <div className="label">Progress to the next milestone</div>
                <Meter
                  value={report.currentStreak}
                  max={report.nextMilestone}
                  tone="coral"
                  label="Progress towards the next milestone"
                />
                <p className="hint mt-1">
                  {report.currentStreak} of {report.nextMilestone} days.
                  {report.projectedMilestoneDate
                    ? ` On this run it lands on ${formatHabitDate(report.projectedMilestoneDate)}.`
                    : ' Log a day to start a streak.'}
                </p>
              </div>

              <section className="min-w-0">
                <h3 className="font-display text-sm font-bold">Details</h3>
                <ul className="mt-1 flex flex-col gap-1">
                  <li className="border-2 border-ink bg-card px-3 py-2 text-[13px]">
                    Current streak started{' '}
                    <strong>
                      {report.currentStreakStart ? formatHabitDate(report.currentStreakStart) : '—'}
                    </strong>
                  </li>
                  <li className="border-2 border-ink bg-card px-3 py-2 text-[13px]">
                    Longest streak ran{' '}
                    <strong>
                      {report.longestStreakStart && report.longestStreakEnd
                        ? `${formatHabitDate(report.longestStreakStart)} → ${formatHabitDate(report.longestStreakEnd)}`
                        : '—'}
                    </strong>
                  </li>
                </ul>
              </section>

              <section className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                  Milestones <Tag tone="blue">{MILESTONES.length} levels</Tag>
                </h3>
                <ul className="mt-1 flex flex-wrap gap-2">
                  {MILESTONES.map((milestone) => (
                    <li key={milestone}>
                      <span
                        className={
                          report.longestStreak >= milestone
                            ? 'chip chip-mint'
                            : report.currentStreak >= milestone
                              ? 'chip chip-yellow'
                              : 'chip'
                        }
                      >
                        {milestone}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="hint mt-1">
                  Filled milestones are ones you have already reached; highlighted ones are within your
                  current run.
                </p>
              </section>

              {report.duplicates.length > 0 && (
                <Note tone="yellow">
                  {report.duplicates.length} date
                  {report.duplicates.length === 1 ? ' was' : 's were'} logged more than once and
                  {report.duplicates.length === 1 ? ' was' : ' were'} counted once.
                </Note>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainText} label="Copy streak report" size="sm" />
                <DownloadButton value={plainText} filename="habit-streak.txt" label="Download" size="sm" />
              </div>

              <p className="hint">
                Streaks are counted from the dates you typed — calculated in this tab, nothing is uploaded.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
