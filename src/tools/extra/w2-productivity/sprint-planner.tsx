import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { parseSprintTasks, planSprint } from './lib-planning'
import { DataTable, Meter, Note, NumberField, Tag, TextAreaField } from './ui'

const SAMPLE_BACKLOG = [
  'Fix the checkout race condition | 5',
  'Add SSO to the admin panel | 8',
  'Rewrite the onboarding email | 3',
  'Upgrade the database driver | 5',
  'Instrument the signup funnel | 3',
  'Migrate the settings table | 8',
].join('\n')

/**
 * Fit a backlog into a sprint.
 *
 * Tasks are taken in the order you listed them — that order is the priority
 * order — and anything that does not fit is flagged. The tool also works out
 * the biggest pack that would fit, which sometimes holds more work than
 * strict priority does.
 */
export default function SprintPlanner({ tool }: ToolComponentProps) {
  void tool

  const [backlog, setBacklog] = useState(SAMPLE_BACKLOG)
  const [capacity, setCapacity] = useState('21')

  const parsed = useMemo(() => parseSprintTasks(backlog), [backlog])
  const cap = Number(capacity) > 0 ? Number(capacity) : 0
  const plan = useMemo(() => planSprint(parsed.tasks, cap), [parsed.tasks, cap])

  const plainText = useMemo(() => {
    const lines = [
      `Sprint capacity: ${plan.capacity} points`,
      '',
      `COMMITTED (${plan.committed.length}) — ${plan.committedPoints} points`,
      ...plan.committed.map((task) => `- ${task.name} (${task.estimate})`),
      '',
      `DID NOT FIT (${plan.deferred.length}) — ${plan.deferredPoints} points`,
      ...plan.deferred.map((task) => `- ${task.name} (${task.estimate})`),
    ]
    return lines.join('\n')
  }, [plan])

  const reset = () => {
    setBacklog('')
    setCapacity('21')
  }

  return (
    <ToolShell
      inputTitle="Backlog"
      outputTitle="Sprint plan"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <NumberField
            label="Sprint capacity (points)"
            value={capacity}
            onChange={setCapacity}
            step={1}
            min={0}
            hint="Story points, hours or t-shirt sizes — whatever your team counts in."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Backlog (task | estimate)"
            value={backlog}
            onChange={setBacklog}
            rows={11}
            placeholder="Fix the checkout race condition | 5"
            hint="One task per line, in priority order. The order you type is the order they are taken."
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
          <StatRow>
            <StatBox label="Capacity" value={plan.capacity} tone="yellow" hint="points" />
            <StatBox label="Committed" value={plan.committedPoints} tone="mint" hint="points" />
            <StatBox
              label="Left over"
              value={plan.remaining}
              tone="blue"
              hint={`${Math.round(plan.utilisation)}% used`}
            />
            <StatBox label="Did not fit" value={plan.deferred.length} tone="coral" hint="tasks" />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Capacity used</div>
            <Meter
              value={plan.committedPoints}
              max={plan.capacity}
              tone={plan.utilisation > 100 ? 'coral' : 'mint'}
              label="Sprint capacity used"
            />
            <p className="hint mt-1">
              {plan.committedPoints} of {plan.capacity} points ({Math.round(plan.utilisation)}%).
            </p>
          </div>

          {parsed.tasks.length === 0 ? (
            <Note tone="blue">
              Add tasks with an estimate on the left. A task is committed when it fits the capacity
              and the tasks before it.
            </Note>
          ) : (
            <>
              <section className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                  Committed <Tag tone="mint">{plan.committed.length}</Tag>
                </h3>
                <ul className="mt-1 flex flex-col gap-1">
                  {plan.committed.map((task) => (
                    <li
                      key={task.name}
                      className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-accent-mint/30 px-3 py-2 text-[13px]"
                    >
                      <span className="break-words">{task.name}</span>
                      <span className="font-mono text-[11px] text-ink-600">{task.estimate} pts</span>
                    </li>
                  ))}
                </ul>
              </section>

              {plan.deferred.length > 0 && (
                <section className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                    Does not fit <Tag tone="coral">{plan.deferred.length}</Tag>
                  </h3>
                  <ul className="mt-1 flex flex-col gap-1">
                    {plan.deferred.map((task) => (
                      <li
                        key={task.name}
                        className="flex flex-wrap items-center justify-between gap-2 border-2 border-ink bg-accent-coral/30 px-3 py-2 text-[13px]"
                      >
                        <span className="break-words">{task.name}</span>
                        <span className="font-mono text-[11px] text-ink-600">{task.estimate} pts</span>
                      </li>
                    ))}
                  </ul>
                  <p className="hint mt-1">
                    {plan.deferredPoints} points of work did not fit in this sprint.
                  </p>
                </section>
              )}
            </>
          )}

          {plan.optimalDiffers && plan.optimal && (
            <Note tone="yellow">
              There is room for more work if you are willing to re-order. The largest pack that fits
              holds {plan.optimal.count} tasks ({plan.optimal.points} points):{' '}
              {plan.optimal.tasks.map((task) => task.name).join(', ')}.
            </Note>
          )}

          {plan.bestSwap && (
            <Note tone="blue">
              Cheapest swap: drop <strong>{plan.bestSwap.drop.name}</strong> ({plan.bestSwap.drop.estimate}{' '}
              points) to take on <strong>{plan.bestSwap.add.name}</strong> ({plan.bestSwap.add.estimate}{' '}
              points) — that lands the sprint at {plan.bestSwap.newPoints} points.
            </Note>
          )}

          {plan.deferred.length > 0 && plan.remaining >= 3 && (
            <Note tone="coral">
              There are {plan.remaining} points still spare but the next task needs more than that —
              the remaining work cannot start until something else is dropped.
            </Note>
          )}

          <DataTable
            head={['Task', 'Estimate', 'Decision']}
            rows={[
              ...plan.committed.map((task) => [task.name, task.estimate, 'Committed']),
              ...plan.deferred.map((task) => [task.name, task.estimate, 'Does not fit']),
            ]}
            align={['left', 'right', 'left']}
          />

          <div className="flex flex-wrap gap-2">
            <CopyButton value={plainText} label="Copy sprint plan" size="sm" />
            <DownloadButton value={plainText} filename="sprint-plan.txt" label="Download" size="sm" />
          </div>

          <p className="hint">
            Fitted by arithmetic in this tab — no account, no upload, no AI.
          </p>
        </div>
      }
    />
  )
}
