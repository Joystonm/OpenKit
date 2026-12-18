import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  BooleanError,
  allAssignments,
  collectAllVariables,
  evaluateBoolean,
  parseBoolean,
  prettyBoolean,
} from './boolean'
import type { BoolNode } from './boolean'
import { Field, StepLine, SubHead, TextAreaField } from './ui'

type Method = 'model' | 'contradiction'

const METHOD_OPTIONS: { value: Method; label: string }[] = [
  { value: 'model', label: 'Model checking (check every assignment)' },
  { value: 'contradiction', label: 'Refutation (assume the opposite)' },
]

const SAMPLE_PREMISES = `P AND Q
P OR NOT P`

const MAX_VARIABLES = 10

interface Row {
  assignment: Record<string, boolean>
  premiseValues: boolean[]
  goalValue: boolean
}

interface Analysis {
  error: string | null
  premiseLines: string[]
  goalNode: BoolNode | null
  variables: string[]
  rows: Row[]
  satisfying: Row[]
  counterexamples: Row[]
  consistent: boolean
  entailed: boolean
  checked: number
}

const EMPTY_ANALYSIS: Analysis = {
  error: null,
  premiseLines: [],
  goalNode: null,
  variables: [],
  rows: [],
  satisfying: [],
  counterexamples: [],
  consistent: false,
  entailed: false,
  checked: 0,
}

export default function ProofAssistant(_props: ToolComponentProps) {
  const [premiseText, setPremiseText] = useState(SAMPLE_PREMISES)
  const [goal, setGoal] = useState('P')
  const [method, setMethod] = useState<Method>('model')

  const analysis = useMemo<Analysis>(() => {
    const premiseLines = premiseText
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')

    const nodes: BoolNode[] = []
    for (let index = 0; index < premiseLines.length; index += 1) {
      try {
        nodes.push(parseBoolean(premiseLines[index]))
      } catch (error) {
        const message =
          error instanceof BooleanError ? error.message : 'That premise could not be read.'
        return { ...EMPTY_ANALYSIS, error: `Line ${index + 1} (${premiseLines[index]}): ${message}` }
      }
    }

    let goalNode: BoolNode
    try {
      goalNode = parseBoolean(goal)
    } catch (error) {
      const message = error instanceof BooleanError ? error.message : 'That goal could not be read.'
      return { ...EMPTY_ANALYSIS, error: `Goal: ${message}` }
    }

    const variables = collectAllVariables([...premiseLines, goal])
    if (variables.length > MAX_VARIABLES) {
      return {
        ...EMPTY_ANALYSIS,
        error: `This checks up to ${MAX_VARIABLES} variables and the problem uses ${variables.length}. Split the argument into smaller steps.`,
      }
    }

    const assignments = allAssignments(variables)
    const rows: Row[] = assignments.map((assignment) => ({
      assignment,
      premiseValues: nodes.map((node) => evaluateBoolean(node, assignment)),
      goalValue: evaluateBoolean(goalNode, assignment),
    }))

    const satisfying = rows.filter((row) => row.premiseValues.every((value) => value))
    const counterexamples = satisfying.filter((row) => !row.goalValue)
    const consistent = satisfying.length > 0
    const entailed = consistent && counterexamples.length === 0

    return {
      error: null,
      premiseLines,
      goalNode,
      variables,
      rows,
      satisfying,
      counterexamples,
      consistent,
      entailed,
      checked: rows.length,
    }
  }, [premiseText, goal])

  const goalText = analysis.goalNode ? prettyBoolean(analysis.goalNode) : goal.trim()

  const report = useMemo(() => {
    if (!analysis || analysis.error) return ''
    const lines: string[] = []
    lines.push('PROPOSITIONAL PROOF ASSISTANT')
    lines.push('')
    lines.push('Premises:')
    for (const premise of analysis.premiseLines) lines.push(`  ${premise}`)
    lines.push(`Goal: ${goal.trim()}`)
    lines.push('')
    lines.push(
      analysis.consistent
        ? analysis.entailed
          ? 'Verdict: the goal follows from the premises.'
          : 'Verdict: the goal does NOT follow from the premises.'
        : 'Verdict: the premises are inconsistent, so the goal follows vacuously.',
    )
    lines.push(`Variables: ${analysis.variables.join(', ') || 'none'}`)
    lines.push(`Assignments checked: ${analysis.checked}`)
    if (!analysis.consistent) {
      lines.push('No assignment makes every premise true, so nothing can be concluded from a contradiction.')
    }
    if (analysis.counterexamples.length > 0) {
      lines.push('')
      lines.push('Counterexample(s):')
      for (const row of analysis.counterexamples) {
        const values = analysis.variables.map((name) => `${name}=${row.assignment[name] ? 'TRUE' : 'FALSE'}`)
        lines.push(`  ${values.join(', ')}  (goal is FALSE)`)
      }
    }
    lines.push('')
    lines.push('This tool reasons about propositional logic only.')
    return lines.join('\n')
  }, [analysis, goal])

  return (
    <ToolShell
      inputTitle="Argument"
      outputTitle="Analysis"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Premises (one per line)"
            value={premiseText}
            onChange={setPremiseText}
            rows={6}
            placeholder="P AND Q&#10;P OR NOT P"
            hint="Use AND, OR, NOT and XOR, or the symbols &, |, ! and ^."
          />
          <Field
            label="Goal to prove"
            value={goal}
            onChange={setGoal}
            placeholder="P"
            hint="The tool reports whether this goal must be true whenever every premise is true."
          />
          <div>
            <span className="label">Method</span>
            <div className="flex flex-wrap gap-2">
              {METHOD_OPTIONS.map((option) => {
                const isOn = method === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isOn}
                    onClick={() => setMethod(option.value)}
                    className={`chip ${isOn ? 'chip-ink' : 'chip-blue'} cursor-pointer`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setPremiseText(SAMPLE_PREMISES)
                setGoal('P')
                setMethod('model')
              }}
            >
              Load example
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setPremiseText('')
                setGoal('')
              }}
            >
              Clear
            </Button>
          </div>
          <p className="hint">
            Everything happens in your browser. This tool covers propositional logic only — it cannot reason about
            predicates, quantifiers or mathematical proofs.
          </p>
        </>
      }
      output={
        <>
          {analysis?.error && (
            <ErrorState title="That argument could not be read" message={analysis.error} />
          )}

          {analysis && !analysis.error && (
            <>
              <StatRow>
                <StatBox
                  label="Variables"
                  value={analysis.variables.join(', ') || 'none'}
                  tone="blue"
                />
                <StatBox label="Assignments checked" value={String(analysis.checked)} tone="yellow" />
                <StatBox label="Premises" value={String(analysis.premiseLines.length)} tone="coral" />
                <StatBox
                  label="Counterexamples"
                  value={String(analysis.counterexamples.length)}
                  tone="mint"
                />
              </StatRow>

              <div
                className={`border-2 border-ink p-4 ${
                  !analysis.consistent
                    ? 'bg-accent-yellow/50'
                    : analysis.entailed
                      ? 'bg-accent-mint/50'
                      : 'bg-accent-coral/50'
                }`}
              >
                <SubHead>Verdict</SubHead>
                <p className="mt-1 font-display text-sm font-bold">
                  {!analysis.consistent
                    ? 'The premises are inconsistent — no assignment makes them all true, so the goal follows vacuously.'
                    : analysis.entailed
                      ? `Yes — ${goalText} follows from the premises.`
                      : `No — ${goalText} does not follow from the premises.`}
                </p>
                {!analysis.consistent && (
                  <p className="mt-1 text-sm text-ink-600">
                    Be careful: an inconsistent argument proves anything, so check the premises before relying on the
                    conclusion.
                  </p>
                )}
              </div>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Working</SubHead>
                <div className="mt-3 space-y-2">
                  {method === 'model' ? (
                    <>
                      <StepLine>
                        Step 1 — the variables are{' '}
                        {analysis.variables.length > 0 ? analysis.variables.join(', ') : 'none'}, so there are{' '}
                        {analysis.checked} possible assignments.
                      </StepLine>
                      <StepLine>Step 2 — evaluate every premise under each assignment.</StepLine>
                      <StepLine>
                        Step 3 — {analysis.satisfying.length} assignment
                        {analysis.satisfying.length === 1 ? '' : 's'} make every premise true.
                      </StepLine>
                      <StepLine>
                        Step 4 — check the goal under each of those. It is false in{' '}
                        {analysis.counterexamples.length} of them.
                      </StepLine>
                      <StepLine>
                        {analysis.entailed
                          ? 'Step 5 — no assignment satisfies the premises while making the goal false, so the goal follows.'
                          : 'Step 5 — the goal can be false while the premises are true, so it does not follow.'}
                      </StepLine>
                    </>
                  ) : (
                    <>
                      <StepLine>
                        Step 1 — assume the opposite: NOT ({goalText}).
                      </StepLine>
                      <StepLine>
                        Step 2 — look for an assignment where every premise is true and the assumed opposite is also
                        true.
                      </StepLine>
                      <StepLine>
                        Step 3 — {analysis.counterexamples.length} such assignment
                        {analysis.counterexamples.length === 1 ? '' : 's'} found.
                      </StepLine>
                      <StepLine>
                        {analysis.entailed
                          ? 'Step 4 — no contradiction, so the opposite cannot hold and the goal follows.'
                          : 'Step 4 — the contradiction exists, so the goal does not follow.'}
                      </StepLine>
                    </>
                  )}
                </div>
              </div>

              {analysis.counterexamples.length > 0 && (
                <div className="border-2 border-ink bg-card p-4">
                  <SubHead>Counterexample</SubHead>
                  <p className="hint mt-1">
                    This assignment makes every premise true and the goal false.
                  </p>
                  <div className="mt-3 max-w-full overflow-x-auto">
                    <table className="border-collapse text-sm">
                      <thead>
                        <tr>
                          {analysis.variables.map((name) => (
                            <th
                              key={name}
                              className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-xs uppercase tracking-wide"
                            >
                              {name}
                            </th>
                          ))}
                          {analysis.premiseLines.map((premise, index) => (
                            <th
                              key={`premise-${index}`}
                              className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-xs uppercase tracking-wide"
                            >
                              {premise}
                            </th>
                          ))}
                          <th className="border-2 border-ink bg-accent-blue px-3 py-2 font-display text-xs uppercase tracking-wide">
                            Goal
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.counterexamples.map((row, rowIndex) => (
                          <tr key={`counter-${rowIndex}`}>
                            {analysis.variables.map((name) => (
                              <td key={name} className="border-2 border-ink bg-card px-3 py-2 font-mono">
                                {row.assignment[name] ? 'T' : 'F'}
                              </td>
                            ))}
                            {row.premiseValues.map((value, index) => (
                              <td key={`value-${index}`} className="border-2 border-ink bg-card px-3 py-2 font-mono">
                                {value ? 'T' : 'F'}
                              </td>
                            ))}
                            <td className="border-2 border-ink bg-accent-coral px-3 py-2 font-mono font-bold">F</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {analysis.consistent && analysis.satisfying.length > 0 && (
                <div className="border-2 border-ink bg-card p-4">
                  <SubHead>Models of the premises ({analysis.satisfying.length})</SubHead>
                  <ul className="mt-2 space-y-1 font-mono text-xs">
                    {analysis.satisfying.slice(0, 12).map((row, index) => (
                      <li key={`model-${index}`}>
                        {analysis.variables
                          .map((name) => `${name}=${row.assignment[name] ? 'T' : 'F'}`)
                          .join(', ') || '(no variables)'}
                      </li>
                    ))}
                  </ul>
                  {analysis.satisfying.length > 12 && (
                    <p className="hint mt-1">
                      Showing the first 12 of {analysis.satisfying.length} models.
                    </p>
                  )}
                </div>
              )}

              <div className="border-2 border-ink bg-accent-yellow/40 p-4">
                <SubHead>Scope</SubHead>
                <p className="mt-1 text-sm text-ink-700">
                  This assistant checks propositional logic only. It enumerates every truth assignment, so it decides
                  entailment for arguments built from AND, OR, NOT and XOR. Predicates, quantifiers, arithmetic and
                  mathematical proofs are out of scope.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy analysis" size="sm" />
                <DownloadButton value={report} filename="proof-analysis.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
