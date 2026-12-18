import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { parsePriorityTasks, scorePriorities, type Quadrant } from './lib-planning'
import { DataTable, Meter, Note, NumberField, Tag, TextAreaField } from './ui'

const SAMPLE_TASKS = [
  'Pay the overdue invoice | 5 | 4',
  'Reply to the customer complaint | 5 | 5',
  'Draft the quarterly report | 2 | 4',
  'Book the dentist | 3 | 1',
  'Fix the production error | 5 | 5',
  'Research new analytics tools | 1 | 3',
].join('\n')

const QUADRANT_LABELS: Record<Quadrant, string> = {
  'do-first': 'Do first',
  schedule: 'Schedule',
  delegate: 'Delegate',
  eliminate: 'Eliminate',
}

const QUADRANT_TONES: Record<Quadrant, 'yellow' | 'blue' | 'coral' | 'mint'> = {
  'do-first': 'yellow',
  schedule: 'blue',
  delegate: 'coral',
  eliminate: 'mint',
}

/**
 * Score tasks on urgency and importance and rank them.
 *
 * The two weights are percentages of the total, so 60/40 means urgency counts
 * 1.5 times as much as importance. The quadrant each task falls into comes
 * from the midpoint of the scale you choose.
 */
export default function PriorityScoreCalculator({ tool }: ToolComponentProps) {
  void tool

  const [tasksText, setTasksText] = useState(SAMPLE_TASKS)
  const [urgencyWeight, setUrgencyWeight] = useState('60')
  const [importanceWeight, setImportanceWeight] = useState('40')
  const [scale, setScale] = useState('5')

  const parsed = useMemo(() => parsePriorityTasks(tasksText), [tasksText])

  const scored = useMemo(() => {
    const u = Number(urgencyWeight)
    const i = Number(importanceWeight)
    const s = Number(scale)
    if (!Number.isFinite(u) || !Number.isFinite(i) || u < 0 || i < 0) return null
    if (!Number.isFinite(s) || s < 2) return null
    return scorePriorities(parsed.tasks, u, i, s)
  }, [parsed.tasks, urgencyWeight, importanceWeight, scale])

  const maxScore = useMemo(() => {
    const s = Number(scale) > 1 ? Number(scale) : 5
    return s
  }, [scale])

  const plainText = useMemo(() => {
    if (!scored) return ''
    return scored
      .map(
        (task) =>
          `${task.rank}. ${task.name} — score ${task.score.toFixed(1)} (${QUADRANT_LABELS[task.quadrant]})`,
      )
      .join('\n')
  }, [scored])

  const quadrantCounts = useMemo(() => {
    const tally: Record<Quadrant, number> = {
      'do-first': 0,
      schedule: 0,
      delegate: 0,
      eliminate: 0,
    }
    for (const task of scored ?? []) tally[task.quadrant] += 1
    return tally
  }, [scored])

  const reset = () => {
    setTasksText('')
    setUrgencyWeight('60')
    setImportanceWeight('40')
    setScale('5')
  }

  return (
    <ToolShell
      inputTitle="Tasks"
      outputTitle="Ranked list"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          <NumberField
            label="Urgency weight (%)"
            value={urgencyWeight}
            onChange={setUrgencyWeight}
            step={5}
            min={0}
            hint="How much urgency counts."
          />
          <NumberField
            label="Importance weight (%)"
            value={importanceWeight}
            onChange={setImportanceWeight}
            step={5}
            min={0}
            hint="How much importance counts."
          />
          <NumberField
            label="Rating scale"
            value={scale}
            onChange={setScale}
            step={1}
            min={2}
            hint="Highest rating you use — 5 or 10."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Tasks (task | urgency | importance)"
            value={tasksText}
            onChange={setTasksText}
            rows={11}
            placeholder="Pay the overdue invoice | 5 | 4"
            hint={`Rate each task from 1 to ${scale}. Urgency and importance both feed the score.`}
          />

          {parsed.invalid.length > 0 && (
            <ErrorState
              title="Some tasks could not be read"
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
          {!scored ? (
            <ErrorState
              title="Check the weights"
              message="The weights must be zero or more and the scale at least 2."
              onRetry={reset}
            />
          ) : scored.length === 0 ? (
            <Note tone="blue">
              Add tasks with an urgency and an importance rating on the left and they will be scored
              and ranked here.
            </Note>
          ) : (
            <>
              <StatRow>
                <StatBox label="Tasks scored" value={scored.length} tone="yellow" />
                <StatBox label="Do first" value={quadrantCounts['do-first']} tone="coral" />
                <StatBox label="Schedule" value={quadrantCounts.schedule} tone="blue" />
                <StatBox label="Eliminate" value={quadrantCounts.eliminate} tone="mint" />
              </StatRow>

              <ol className="flex flex-col gap-1">
                {scored.map((task) => (
                  <li
                    key={task.name}
                    className="min-w-0 border-2 border-ink bg-card px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-display text-sm font-bold">
                        <span className="font-mono text-ink-400">{task.rank}.</span> {task.name}
                      </span>
                      <Tag tone={QUADRANT_TONES[task.quadrant]}>
                        {QUADRANT_LABELS[task.quadrant]}
                      </Tag>
                    </div>
                    <div className="mt-1">
                      <Meter
                        value={task.score}
                        max={maxScore}
                        tone={QUADRANT_TONES[task.quadrant]}
                        label={`${task.name} priority score`}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-ink-600">
                      Score {task.score.toFixed(1)} of {maxScore} — {task.reason}.
                    </p>
                  </li>
                ))}
              </ol>

              <DataTable
                head={['#', 'Task', 'Urgency', 'Importance', 'Score', 'Quadrant']}
                rows={scored.map((task) => [
                  task.rank,
                  task.name,
                  task.urgency,
                  task.importance,
                  task.score.toFixed(1),
                  QUADRANT_LABELS[task.quadrant],
                ])}
                align={['right', 'left', 'right', 'right', 'right', 'left']}
              />

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainText} label="Copy ranked list" size="sm" />
                <DownloadButton value={plainText} filename="priorities.txt" label="Download" size="sm" />
              </div>

              <p className="hint">
                Scores come from the weights above — no AI is involved and nothing leaves this tab.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
