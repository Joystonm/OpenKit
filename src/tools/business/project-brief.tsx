import { useMemo, useRef, useState } from 'react'
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText, safeFilename } from '@/utils/download'

interface Phase {
  id: string
  name: string
  weeks: string
}

interface Stakeholder {
  id: string
  name: string
  role: string
}

interface BriefState {
  projectName: string
  objective: string
  background: string
  audience: string
  scopeIn: string
  scopeOut: string
  deliverables: string[]
  budget: string
  deadline: string
  tech: string
  phases: Phase[]
  stakeholders: Stakeholder[]
  successCriteria: string[]
  risks: string[]
}

function emptyState(): BriefState {
  return {
    projectName: '',
    objective: '',
    background: '',
    audience: '',
    scopeIn: '',
    scopeOut: '',
    deliverables: [''],
    budget: '',
    deadline: '',
    tech: '',
    phases: [{ id: 'phase-1', name: '', weeks: '' }],
    stakeholders: [{ id: 'stakeholder-1', name: '', role: '' }],
    successCriteria: [''],
    risks: [''],
  }
}

function cleanList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean)
}

function bulletList(values: string[]): string[] {
  const filled = cleanList(values)
  if (filled.length === 0) return ['- _Not specified._']
  return filled.map((value) => `- ${value}`)
}

export default function ProjectBriefBuilderTool({ tool }: ToolComponentProps) {
  void tool

  const counter = useRef(1)
  const nextId = (prefix: string) => {
    counter.current += 1
    return `${prefix}-${counter.current}`
  }

  const [brief, setBrief] = useState<BriefState>(emptyState)

  const markdown = useMemo(() => {
    const lines: string[] = []
    lines.push(`# Project brief: ${brief.projectName.trim() || 'Untitled project'}`)
    lines.push('')

    lines.push('## Objective')
    lines.push(brief.objective.trim() || '_Not specified._')
    lines.push('')

    lines.push('## Background')
    lines.push(brief.background.trim() || '_Not specified._')
    lines.push('')

    lines.push('## Audience')
    lines.push(brief.audience.trim() || '_Not specified._')
    lines.push('')

    lines.push('## Scope')
    lines.push('')
    lines.push('**In scope**')
    lines.push(...bulletList(brief.scopeIn.split('\n')))
    lines.push('')
    lines.push('**Out of scope**')
    lines.push(...bulletList(brief.scopeOut.split('\n')))
    lines.push('')

    lines.push('## Deliverables')
    lines.push(...bulletList(brief.deliverables))
    lines.push('')

    lines.push('## Constraints')
    lines.push(`- Budget: ${brief.budget.trim() || 'Not specified'}`)
    lines.push(`- Deadline: ${brief.deadline.trim() || 'Not specified'}`)
    lines.push(`- Technology: ${brief.tech.trim() || 'Not specified'}`)
    lines.push('')

    lines.push('## Timeline')
    const phases = brief.phases.filter((phase) => phase.name.trim())
    if (phases.length === 0) {
      lines.push('- _No phases defined._')
    } else {
      lines.push('| Phase | Duration |')
      lines.push('| --- | --- |')
      phases.forEach((phase) => {
        const weeks = phase.weeks.trim() || 'Not specified'
        lines.push(`| ${phase.name.trim()} | ${weeks} |`)
      })
    }
    lines.push('')

    lines.push('## Stakeholders')
    const stakeholders = brief.stakeholders.filter((person) => person.name.trim())
    if (stakeholders.length === 0) {
      lines.push('- _No stakeholders listed._')
    } else {
      lines.push('| Name | Role |')
      lines.push('| --- | --- |')
      stakeholders.forEach((person) => {
        lines.push(`| ${person.name.trim()} | ${person.role.trim() || 'Not specified'} |`)
      })
    }
    lines.push('')

    lines.push('## Success criteria')
    lines.push(...bulletList(brief.successCriteria))
    lines.push('')

    lines.push('## Risks')
    lines.push(...bulletList(brief.risks))
    lines.push('')

    return lines.join('\n')
  }, [brief])

  const [error, setError] = useState<string | null>(null)

  const update = <K extends keyof BriefState>(key: K, value: BriefState[K]) => {
    setBrief((current) => ({ ...current, [key]: value }))
  }

  const updateList = (key: 'deliverables' | 'successCriteria' | 'risks', index: number, value: string) => {
    setBrief((current) => {
      const next = [...current[key]]
      next[index] = value
      return { ...current, [key]: next }
    })
  }

  const removeList = (key: 'deliverables' | 'successCriteria' | 'risks', index: number) => {
    setBrief((current) => {
      const next = current[key].filter((_, position) => position !== index)
      return { ...current, [key]: next.length === 0 ? [''] : next }
    })
  }

  const reset = () => {
    counter.current = 1
    setBrief(emptyState())
    setError(null)
  }

  const filename = `${safeFilename(brief.projectName.trim() || 'project-brief')}.md`

  return (
    <ToolShell
      inputTitle="Brief inputs"
      outputTitle="Project brief"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="pb-name">
              Project name
            </label>
            <input
              id="pb-name"
              className="input"
              value={brief.projectName}
              onChange={(e) => update('projectName', e.target.value)}
              placeholder="Website relaunch"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="pb-objective">
              Objective
            </label>
            <textarea
              id="pb-objective"
              className="textarea"
              rows={2}
              value={brief.objective}
              onChange={(e) => update('objective', e.target.value)}
              placeholder="What should be true when this project is done?"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="pb-background">
              Background
            </label>
            <textarea
              id="pb-background"
              className="textarea"
              rows={3}
              value={brief.background}
              onChange={(e) => update('background', e.target.value)}
              placeholder="Why now, and what led to this project?"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="pb-audience">
              Audience
            </label>
            <textarea
              id="pb-audience"
              className="textarea"
              rows={2}
              value={brief.audience}
              onChange={(e) => update('audience', e.target.value)}
              placeholder="Who is this for?"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="pb-scope-in">
                In scope (one per line)
              </label>
              <textarea
                id="pb-scope-in"
                className="textarea"
                rows={4}
                value={brief.scopeIn}
                onChange={(e) => update('scopeIn', e.target.value)}
                placeholder={'New marketing site\nCheckout redesign'}
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="pb-scope-out">
                Out of scope (one per line)
              </label>
              <textarea
                id="pb-scope-out"
                className="textarea"
                rows={4}
                value={brief.scopeOut}
                onChange={(e) => update('scopeOut', e.target.value)}
                placeholder={'Native mobile app\nNew ERP integration'}
              />
            </div>
          </div>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Deliverables
            </legend>
            <div className="flex flex-col gap-2">
              {brief.deliverables.map((entry, index) => (
                <div key={`deliverable-${index}`} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`pb-deliverable-${index}`}>
                      Deliverable {index + 1}
                    </label>
                    <input
                      id={`pb-deliverable-${index}`}
                      className="input"
                      value={entry}
                      onChange={(e) => updateList('deliverables', index, e.target.value)}
                      placeholder="Signed-off homepage designs"
                    />
                  </div>
                  <IconButton
                    label={`Remove deliverable ${index + 1}`}
                    variant="danger"
                    onClick={() => removeList('deliverables', index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() => update('deliverables', [...brief.deliverables, ''])}
              >
                Add deliverable
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Constraints
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="label" htmlFor="pb-budget">
                  Budget
                </label>
                <input
                  id="pb-budget"
                  className="input"
                  value={brief.budget}
                  onChange={(e) => update('budget', e.target.value)}
                  placeholder="£25,000"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="pb-deadline">
                  Deadline
                </label>
                <input
                  id="pb-deadline"
                  className="input"
                  value={brief.deadline}
                  onChange={(e) => update('deadline', e.target.value)}
                  placeholder="End of Q3"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="pb-tech">
                  Tech constraints
                </label>
                <input
                  id="pb-tech"
                  className="input"
                  value={brief.tech}
                  onChange={(e) => update('tech', e.target.value)}
                  placeholder="Must stay on Shopify"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Timeline phases
            </legend>
            <div className="flex flex-col gap-2">
              {brief.phases.map((phase, index) => (
                <div key={phase.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`${phase.id}-name`}>
                      Phase {index + 1}
                    </label>
                    <input
                      id={`${phase.id}-name`}
                      className="input"
                      value={phase.name}
                      onChange={(e) =>
                        update(
                          'phases',
                          brief.phases.map((entry) =>
                            entry.id === phase.id ? { ...entry, name: e.target.value } : entry,
                          ),
                        )
                      }
                      placeholder="Discovery"
                    />
                  </div>
                  <div className="w-[130px]">
                    <label className="label" htmlFor={`${phase.id}-weeks`}>
                      Weeks
                    </label>
                    <input
                      id={`${phase.id}-weeks`}
                      className="input"
                      value={phase.weeks}
                      onChange={(e) =>
                        update(
                          'phases',
                          brief.phases.map((entry) =>
                            entry.id === phase.id ? { ...entry, weeks: e.target.value } : entry,
                          ),
                        )
                      }
                      placeholder="2 weeks"
                    />
                  </div>
                  <IconButton
                    label={`Remove phase ${index + 1}`}
                    variant="danger"
                    onClick={() =>
                      update(
                        'phases',
                        brief.phases.filter((entry) => entry.id !== phase.id),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  update('phases', [...brief.phases, { id: nextId('phase'), name: '', weeks: '' }])
                }
              >
                Add phase
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Stakeholders
            </legend>
            <div className="flex flex-col gap-2">
              {brief.stakeholders.map((person, index) => (
                <div key={person.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[140px] flex-1">
                    <label className="label" htmlFor={`${person.id}-name`}>
                      Stakeholder {index + 1}
                    </label>
                    <input
                      id={`${person.id}-name`}
                      className="input"
                      value={person.name}
                      onChange={(e) =>
                        update(
                          'stakeholders',
                          brief.stakeholders.map((entry) =>
                            entry.id === person.id ? { ...entry, name: e.target.value } : entry,
                          ),
                        )
                      }
                      placeholder="Ada Lovelace"
                    />
                  </div>
                  <div className="w-[170px]">
                    <label className="label" htmlFor={`${person.id}-role`}>
                      Role
                    </label>
                    <input
                      id={`${person.id}-role`}
                      className="input"
                      value={person.role}
                      onChange={(e) =>
                        update(
                          'stakeholders',
                          brief.stakeholders.map((entry) =>
                            entry.id === person.id ? { ...entry, role: e.target.value } : entry,
                          ),
                        )
                      }
                      placeholder="Project sponsor"
                    />
                  </div>
                  <IconButton
                    label={`Remove stakeholder ${index + 1}`}
                    variant="danger"
                    onClick={() =>
                      update(
                        'stakeholders',
                        brief.stakeholders.filter((entry) => entry.id !== person.id),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() =>
                  update('stakeholders', [
                    ...brief.stakeholders,
                    { id: nextId('stakeholder'), name: '', role: '' },
                  ])
                }
              >
                Add stakeholder
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Success criteria
            </legend>
            <div className="flex flex-col gap-2">
              {brief.successCriteria.map((entry, index) => (
                <div key={`criterion-${index}`} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`pb-criterion-${index}`}>
                      Criterion {index + 1}
                    </label>
                    <input
                      id={`pb-criterion-${index}`}
                      className="input"
                      value={entry}
                      onChange={(e) => updateList('successCriteria', index, e.target.value)}
                      placeholder="Conversion rate up 15%"
                    />
                  </div>
                  <IconButton
                    label={`Remove success criterion ${index + 1}`}
                    variant="danger"
                    onClick={() => removeList('successCriteria', index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() => update('successCriteria', [...brief.successCriteria, ''])}
              >
                Add criterion
              </Button>
            </div>
          </fieldset>

          <fieldset className="border-2 border-ink-200 p-3">
            <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
              Risks
            </legend>
            <div className="flex flex-col gap-2">
              {brief.risks.map((entry, index) => (
                <div key={`risk-${index}`} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[160px] flex-1">
                    <label className="label" htmlFor={`pb-risk-${index}`}>
                      Risk {index + 1}
                    </label>
                    <input
                      id={`pb-risk-${index}`}
                      className="input"
                      value={entry}
                      onChange={(e) => updateList('risks', index, e.target.value)}
                      placeholder="Supplier delay on the migration"
                    />
                  </div>
                  <IconButton
                    label={`Remove risk ${index + 1}`}
                    variant="danger"
                    onClick={() => removeList('risks', index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden />}
                onClick={() => update('risks', [...brief.risks, ''])}
              >
                Add risk
              </Button>
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {error && (
            <ErrorState
              title="Brief could not be downloaded"
              message={error}
              onRetry={reset}
            />
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={markdown} label="Copy as Markdown" size="sm" />
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => {
                try {
                  setError(null)
                  downloadText(markdown, filename, 'text/markdown;charset=utf-8')
                } catch (caught) {
                  setError(
                    caught instanceof Error
                      ? caught.message
                      : 'The brief could not be downloaded.',
                  )
                }
              }}
            >
              Download .md
            </Button>
          </div>

          <div className="prose-preview border-2 border-ink bg-card p-4">
            <h1>Project brief: {brief.projectName.trim() || 'Untitled project'}</h1>

            <h2>Objective</h2>
            <p>{brief.objective.trim() || 'Not specified.'}</p>

            <h2>Background</h2>
            <p>{brief.background.trim() || 'Not specified.'}</p>

            <h2>Audience</h2>
            <p>{brief.audience.trim() || 'Not specified.'}</p>

            <h2>Scope</h2>
            <p>
              <strong>In scope</strong>
            </p>
            {cleanList(brief.scopeIn.split('\n')).length === 0 ? (
              <p>Not specified.</p>
            ) : (
              <ul>
                {cleanList(brief.scopeIn.split('\n')).map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            )}
            <p>
              <strong>Out of scope</strong>
            </p>
            {cleanList(brief.scopeOut.split('\n')).length === 0 ? (
              <p>Not specified.</p>
            ) : (
              <ul>
                {cleanList(brief.scopeOut.split('\n')).map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            )}

            <h2>Deliverables</h2>
            {cleanList(brief.deliverables).length === 0 ? (
              <p>Not specified.</p>
            ) : (
              <ul>
                {cleanList(brief.deliverables).map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            )}

            <h2>Constraints</h2>
            <ul>
              <li>Budget: {brief.budget.trim() || 'Not specified'}</li>
              <li>Deadline: {brief.deadline.trim() || 'Not specified'}</li>
              <li>Technology: {brief.tech.trim() || 'Not specified'}</li>
            </ul>

            <h2>Timeline</h2>
            {brief.phases.filter((phase) => phase.name.trim()).length === 0 ? (
              <p>No phases defined.</p>
            ) : (
              <ul>
                {brief.phases
                  .filter((phase) => phase.name.trim())
                  .map((phase) => (
                    <li key={phase.id}>
                      {phase.name.trim()} — {phase.weeks.trim() || 'Not specified'}
                    </li>
                  ))}
              </ul>
            )}

            <h2>Stakeholders</h2>
            {brief.stakeholders.filter((person) => person.name.trim()).length === 0 ? (
              <p>No stakeholders listed.</p>
            ) : (
              <ul>
                {brief.stakeholders
                  .filter((person) => person.name.trim())
                  .map((person) => (
                    <li key={person.id}>
                      {person.name.trim()} — {person.role.trim() || 'Not specified'}
                    </li>
                  ))}
              </ul>
            )}

            <h2>Success criteria</h2>
            {cleanList(brief.successCriteria).length === 0 ? (
              <p>Not specified.</p>
            ) : (
              <ul>
                {cleanList(brief.successCriteria).map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            )}

            <h2>Risks</h2>
            {cleanList(brief.risks).length === 0 ? (
              <p>Not specified.</p>
            ) : (
              <ul>
                {cleanList(brief.risks).map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      }
    />
  )
}
