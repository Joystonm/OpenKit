import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  COMPLEXITY_BANDS,
  CONTINGENCY_MULTIPLIER,
  OVERHEAD_MULTIPLIER,
  estimateEffort,
  parseEstimateTasks,
  round1,
} from './lib-estimate'
import { DataTable, Meter, Note, NumberField, Tag, TextAreaField } from './ui'

const SAMPLE_TASKS = [
  'Design the settings page | 6 | 2',
  'Build the settings API | 12 | 3',
  'Wire up the frontend | 8 | 3',
  'Write the integration tests | 5 | 4',
  'Update the documentation | 3 | 1',
].join('\n')

/**
 * Turn a task breakdown into an effort estimate with a confidence range.
 *
 * Every multiplier is written down: each task carries a complexity rating that
 * picks a low/likely/high multiplier, then an overhead multiplier and a
 * contingency multiplier are applied to the totals. Nothing is hidden.
 */
export default function WorkEstimateGenerator({ tool }: ToolComponentProps) {
  void tool

  const [tasksText, setTasksText] = useState(SAMPLE_TASKS)
  const [hoursPerDay, setHoursPerDay] = useState('6')
  const [overhead, setOverhead] = useState(String(OVERHEAD_MULTIPLIER))
  const [contingency, setContingency] = useState(String(CONTINGENCY_MULTIPLIER))

  const parsed = useMemo(() => parseEstimateTasks(tasksText), [tasksText])

  const estimate = useMemo(() => {
    const perDay = Number(hoursPerDay)
    const over = Number(overhead)
    const cont = Number(contingency)
    if (!Number.isFinite(perDay) || perDay <= 0) return null
    if (!Number.isFinite(over) || over <= 0) return null
    if (!Number.isFinite(cont) || cont <= 0) return null
    return estimateEffort(parsed.tasks, perDay, over, cont)
  }, [parsed.tasks, hoursPerDay, overhead, contingency])

  const plainText = useMemo(() => {
    if (!estimate) return ''
    const lines = [
      `Effort estimate: ${round1(estimate.likelyHours)} hours (likely)`,
      `Range: ${round1(estimate.lowHours)}–${round1(estimate.highHours)} hours`,
      `In days: ${round1(estimate.lowDays)}–${round1(estimate.likelyDays)}–${round1(estimate.highDays)} days at ${estimate.hoursPerDay}h per day`,
      '',
      `Base hours: ${round1(estimate.baseHours)}`,
      `After complexity multipliers: ${round1(estimate.adjustedHours)}`,
      `Overhead ×${estimate.overheadMultiplier}, contingency ×${estimate.contingencyMultiplier}`,
      '',
      'TASKS',
      ...estimate.rows.map(
        (row) =>
          `- ${row.name}: ${round1(row.baseHours)}h base → ${round1(row.likelyHours)}h likely (${row.bandLabel})`,
      ),
    ]
    return lines.join('\n')
  }, [estimate])

  const reset = () => {
    setTasksText('')
    setHoursPerDay('6')
    setOverhead(String(OVERHEAD_MULTIPLIER))
    setContingency(String(CONTINGENCY_MULTIPLIER))
  }

  return (
    <ToolShell
      inputTitle="Task breakdown"
      outputTitle="Estimate"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          <NumberField
            label="Hours per working day"
            value={hoursPerDay}
            onChange={setHoursPerDay}
            step={0.5}
            min={1}
            hint="Used to turn hours into days."
          />
          <NumberField
            label="Overhead multiplier"
            value={overhead}
            onChange={setOverhead}
            step={0.05}
            min={1}
            hint="Meetings, email and admin."
          />
          <NumberField
            label="Contingency multiplier"
            value={contingency}
            onChange={setContingency}
            step={0.05}
            min={1}
            hint="The unknown unknowns."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Tasks (task | hours | complexity 1–5)"
            value={tasksText}
            onChange={setTasksText}
            rows={11}
            placeholder="Build the settings API | 12 | 3"
            hint="Complexity 1 is work you have done before; 5 is barely scoped. It picks the range multipliers."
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
          {!estimate ? (
            <ErrorState
              title="Check the multipliers"
              message="Hours per day and both multipliers must be numbers above zero."
              onRetry={reset}
            />
          ) : estimate.rows.length === 0 ? (
            <Note tone="blue">
              Add tasks with an hour estimate on the left and the range is worked out here.
            </Note>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Likely"
                  value={`${round1(estimate.likelyHours)}h`}
                  tone="mint"
                  hint={`${round1(estimate.likelyDays)} days`}
                />
                <StatBox
                  label="Low"
                  value={`${round1(estimate.lowHours)}h`}
                  tone="blue"
                  hint={`${round1(estimate.lowDays)} days`}
                />
                <StatBox
                  label="High"
                  value={`${round1(estimate.highHours)}h`}
                  tone="coral"
                  hint={`${round1(estimate.highDays)} days`}
                />
                <StatBox
                  label="Base hours"
                  value={round1(estimate.baseHours)}
                  tone="yellow"
                  hint="before multipliers"
                />
              </StatRow>

              <div className="min-w-0">
                <div className="label">Confidence range</div>
                <Meter
                  value={estimate.lowHours}
                  max={estimate.highHours}
                  tone="blue"
                  label="Estimate range"
                />
                <Meter value={estimate.likelyHours} max={estimate.highHours} tone="mint" label="Likely hours" />
                <p className="hint mt-1">
                  Low {round1(estimate.lowHours)}h, likely {round1(estimate.likelyHours)}h, high{' '}
                  {round1(estimate.highHours)}h.
                </p>
              </div>

              <DataTable
                head={['Task', 'Base', 'Rating', 'Low', 'Likely', 'High']}
                rows={estimate.rows.map((row) => [
                  row.name,
                  `${round1(row.baseHours)}h`,
                  row.complexity,
                  `${round1(row.lowHours)}h`,
                  `${round1(row.likelyHours)}h`,
                  `${round1(row.highHours)}h`,
                ])}
                align={['left', 'right', 'right', 'right', 'right', 'right']}
              />

              <section className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                  How the number was reached <Tag tone="yellow">explicit multipliers</Tag>
                </h3>
                <ul className="mt-1 flex flex-col gap-1">
                  <li className="border-2 border-ink bg-card px-3 py-2 font-mono text-[12px]">
                    Base hours: {round1(estimate.baseHours)}h
                  </li>
                  <li className="border-2 border-ink bg-card px-3 py-2 font-mono text-[12px]">
                    After complexity multipliers: {round1(estimate.adjustedHours)}h
                  </li>
                  <li className="border-2 border-ink bg-card px-3 py-2 font-mono text-[12px]">
                    × overhead {estimate.overheadMultiplier} →{' '}
                    {round1(estimate.adjustedHours * estimate.overheadMultiplier)}h
                  </li>
                  <li className="border-2 border-ink bg-card px-3 py-2 font-mono text-[12px]">
                    × contingency {estimate.contingencyMultiplier} → {round1(estimate.likelyHours)}h
                  </li>
                </ul>
              </section>

              <section className="min-w-0">
                <h3 className="font-display text-sm font-bold">Complexity bands</h3>
                <DataTable
                  head={['Rating', 'Meaning', 'Low', 'Likely', 'High']}
                  rows={COMPLEXITY_BANDS.map((band) => [
                    band.rating,
                    band.label,
                    `×${band.low}`,
                    `×${band.likely}`,
                    `×${band.high}`,
                  ])}
                  align={['right', 'left', 'right', 'right', 'right']}
                />
              </section>

              {estimate.wideRange && (
                <Note tone="coral">
                  The high end is more than 50% above the likely figure. Something in this breakdown is
                  less certain than the estimate suggests — worth splitting out the tasks you rated 4 or
                  5.
                </Note>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainText} label="Copy estimate" size="sm" />
                <DownloadButton value={plainText} filename="effort-estimate.txt" label="Download" size="sm" />
              </div>

              <p className="hint">
                Every multiplier above is one you set or one of the five written bands — no AI is
                involved and nothing leaves this tab.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
