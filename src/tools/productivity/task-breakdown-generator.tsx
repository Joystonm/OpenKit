import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField, TextAreaField, TextField } from './ui'
import { TASK_TYPES, buildBreakdown, type TaskType } from './templates'

/**
 * Expand a goal into phases and concrete subtasks using a template written
 * for the type of work being described — a feature ships differently from a
 * migration, and differently again from a research project.
 */
export default function TaskBreakdownGeneratorTool(_props: ToolComponentProps) {
  const [goal, setGoal] = useState('')
  const [type, setType] = useState<TaskType>('feature')
  const [constraints, setConstraints] = useState('')
  const [error, setError] = useState<string | null>(null)

  const phases = useMemo(() => buildBreakdown(goal, type), [goal, type])

  const totalTasks = useMemo(
    () => phases.reduce((sum, phase) => sum + phase.tasks.length, 0),
    [phases],
  )

  const constraintList = useMemo(
    () =>
      constraints
        .split(/[\n,;]+/)
        .map((c) => c.trim())
        .filter(Boolean),
    [constraints],
  )

  const exportText = useMemo(() => {
    const head = [`Breakdown: ${goal.trim() || 'Untitled goal'}`, `Type: ${type}`, '']
    const body = phases
      .map(
        (phase) =>
          `${phase.name} — ${phase.goal}\n${phase.tasks
            .map((task) => `  [ ] ${task}`)
            .join('\n')}\n`,
      )
      .join('\n')
    const tail = constraintList.length
      ? `\nConstraints\n${constraintList.map((c) => `  - ${c}`).join('\n')}\n`
      : ''
    return `${head.join('\n')}${body}${tail}`
  }, [goal, type, phases, constraintList])

  const reset = () => {
    setGoal('')
    setType('feature')
    setConstraints('')
    setError(null)
  }

  const validate = (): boolean => {
    if (!goal.trim()) {
      setError('Describe the goal you want to break down.')
      return false
    }
    setError(null)
    return true
  }

  return (
    <ToolShell
      inputTitle="The goal"
      outputTitle="Breakdown"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Goal"
            htmlFor="tb-goal"
            value={goal}
            onChange={setGoal}
            placeholder="Ship the new checkout experience"
            hint="The goal is woven into the first task of each phase."
          />

          <SelectField
            label="Type of work"
            htmlFor="tb-type"
            value={type}
            onChange={setType}
            options={TASK_TYPES}
            hint="Each type has its own hand-written phase structure."
          />

          <TextAreaField
            label="Constraints (optional)"
            htmlFor="tb-constraints"
            value={constraints}
            onChange={setConstraints}
            rows={4}
            placeholder="Two engineers
Must ship before the summer"
            hint="One per line. These are appended to the plan so they stay visible."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={validate}>
              Validate goal
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && (
            <ErrorState title="Check the goal" message={error} onRetry={validate} />
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Phases" value={phases.length} tone="yellow" />
            <StatBox label="Tasks" value={totalTasks} tone="blue" />
            <StatBox label="Type" value={type} tone="coral" />
            <StatBox label="Constraints" value={constraintList.length} tone="mint" />
          </StatRow>

          {!goal.trim() ? (
            <EmptyState
              title="Nothing to break down yet"
              description="Enter a goal on the left and the plan will appear here."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {phases.map((phase) => (
                <section key={phase.name} className="border-2 border-ink bg-card">
                  <header className="border-b-2 border-ink bg-accent-yellow px-3 py-2">
                    <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                      {phase.name}
                    </h3>
                    <p className="text-[12px] text-ink-700">{phase.goal}</p>
                  </header>
                  <ul className="flex flex-col gap-1.5 px-3 py-2">
                    {phase.tasks.map((task) => (
                      <li key={task} className="flex items-start gap-2">
                        <span className="mt-0.5 h-3.5 w-3.5 shrink-0 border-2 border-ink bg-card" />
                        <span className="text-[13px]">{task}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              {constraintList.length > 0 && (
                <section className="border-2 border-ink bg-accent-coral">
                  <header className="border-b-2 border-ink px-3 py-1.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                      Constraints
                    </h3>
                  </header>
                  <ul className="flex flex-col gap-1 px-3 py-2">
                    {constraintList.map((c) => (
                      <li key={c} className="text-[13px]">
                        • {c}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy plan" size="sm" />
            <DownloadButton value={exportText} filename="task-breakdown.md" label="Download" size="sm" />
          </div>
        </>
      }
    />
  )
}
