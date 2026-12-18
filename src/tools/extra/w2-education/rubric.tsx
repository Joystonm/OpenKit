import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DEFAULT_BANDS, bandFor, parseCriteria, parseLevels, rubricTotal } from './lib'
import type { RubricCriterion, RubricLevel } from './lib'
import { DataTable, Meter, Note, TextAreaField } from './ui'

const CRITERIA_SAMPLE = `Argument and evidence | 40
Structure and organisation | 25
Critical thinking | 20
Referencing and style | 15`

const LEVELS_SAMPLE = `4 | Excellent | Clear thesis, well-evidenced arguments, precise citations
3 | Good | Sound argument with mostly relevant evidence
2 | Adequate | Some relevant evidence, argument sometimes unclear
1 | Weak | Little evidence, unclear argument`

/**
 * Essay rubric builder.
 *
 * Criteria and performance levels are parsed from plain text, then the tool
 * computes a weighted band total for whichever level you pick on each
 * criterion and names the grade that falls into.
 */
export default function EssayRubricBuilder({ tool }: ToolComponentProps) {
  const [criteriaText, setCriteriaText] = useState(CRITERIA_SAMPLE)
  const [levelsText, setLevelsText] = useState(LEVELS_SAMPLE)
  const [choices, setChoices] = useState<Record<string, number>>({})

  const result = useMemo(() => {
    const parsedCriteria = parseCriteria(criteriaText)
    const levels = parseLevels(levelsText)

    if (parsedCriteria.criteria.length === 0) {
      return { ok: false as const, error: 'Add at least one criterion to build a rubric.' }
    }
    if (levels.length < 2) {
      return { ok: false as const, error: 'Add at least two performance levels.' }
    }

    const criteria: RubricCriterion[] = parsedCriteria.criteria
    const totalWeight = criteria.reduce((sum, criterion) => sum + criterion.weight, 0)

    // Criteria with no declared weight share what is left, evenly.
    if (totalWeight > 0) {
      const missing = criteria.filter((criterion) => criterion.weight <= 0)
      if (missing.length > 0) {
        const remaining = Math.max(0, 100 - totalWeight)
        const share = remaining / missing.length
        for (const criterion of missing) criterion.weight = Math.round(share * 100) / 100
      }
    } else {
      const share = 100 / criteria.length
      for (const criterion of criteria) criterion.weight = Math.round(share * 100) / 100
    }

    const weightTotal = criteria.reduce((sum, criterion) => sum + criterion.weight, 0)
    const total = rubricTotal(criteria, levels, choices)
    const band = bandFor(total, DEFAULT_BANDS)
    const topScore = Math.max(...levels.map((level) => level.score), 1)

    const lines: string[] = ['MARKING RUBRIC', '']
    lines.push('Criteria and levels:')
    for (const criterion of criteria) {
      const chosen = choices[criterion.name]
      const level = chosen !== undefined ? levels[chosen] : undefined
      lines.push(`- ${criterion.name} (${criterion.weight}%)${level ? ` — ${level.label}` : ''}`)
    }
    lines.push('')
    lines.push(`Band total: ${Math.round(total * 10) / 10}%  Grade: ${band.label}`)

    return {
      ok: true as const,
      error: null,
      criteria,
      levels,
      errors: parsedCriteria.errors,
      total,
      band,
      weightTotal,
      topScore,
      chosenCount: Object.keys(choices).filter((key) => choices[key] !== undefined).length,
      text: lines.join('\n'),
    }
  }, [criteriaText, levelsText, choices])

  const reset = () => {
    setCriteriaText(CRITERIA_SAMPLE)
    setLevelsText(LEVELS_SAMPLE)
    setChoices({})
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Rubric"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the rubric will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Rubric"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Criteria and weights"
            value={criteriaText}
            onChange={setCriteriaText}
            rows={6}
            placeholder={'Argument and evidence | 40'}
            hint="One per line. Write the weight after a | or a dash; weights are percentages."
          />
          <TextAreaField
            label="Performance levels"
            value={levelsText}
            onChange={setLevelsText}
            rows={6}
            placeholder={'4 | Excellent | What a full-mark answer looks like'}
            hint="One per line: score | label | descriptor. The score sets the scale."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Band total" value={`${Math.round(result.total * 10) / 10}%`} tone="yellow" />
            <StatBox label="Grade" value={result.band.label} tone="mint" />
            <StatBox label="Criteria" value={result.criteria.length} tone="blue" />
            <StatBox
              label="Marked"
              value={`${result.chosenCount}/${result.criteria.length}`}
              tone="coral"
              hint="levels picked"
            />
          </StatRow>

          {result.errors.length > 0 && <Note tone="coral">{result.errors.join(' ')}</Note>}

          <div>
            <h3 className="font-display text-sm font-bold">Weighting</h3>
            <div className="mt-1 flex flex-col gap-1">
              {result.criteria.map((criterion) => (
                <div key={criterion.name}>
                  <div className="flex flex-wrap justify-between gap-2 text-[13px]">
                    <span className="break-words font-mono">{criterion.name}</span>
                    <span className="font-mono text-ink-600">{criterion.weight}%</span>
                  </div>
                  <Meter
                    value={criterion.weight}
                    max={100}
                    tone="blue"
                    label={`Weight for ${criterion.name}`}
                  />
                </div>
              ))}
            </div>
            <p className="hint mt-1">
              Weights add up to {Math.round(result.weightTotal * 100) / 100}% — they are normalised to 100% when the
              total is computed.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Mark each criterion</h3>
            <p className="hint mt-1">Pick the level a script earned to see the band total update.</p>
            <div className="mt-2 flex flex-col gap-2">
              {result.criteria.map((criterion) => (
                <fieldset key={criterion.name} className="min-w-0 border-2 border-ink bg-card p-2">
                  <legend className="px-1 font-mono text-[12px] font-bold">{criterion.name}</legend>
                  <div className="flex flex-wrap gap-1">
                    {result.levels.map((level: RubricLevel, index: number) => {
                      const id = `level-${criterion.name}-${index}`
                      const active = choices[criterion.name] === index
                      return (
                        <label
                          key={id}
                          htmlFor={id}
                          className={`cursor-pointer border-2 border-ink px-2 py-1 text-[12px] ${
                            active ? 'bg-accent-mint font-bold' : 'bg-paper'
                          }`}
                        >
                          <input
                            id={id}
                            type="radio"
                            name={`criterion-${criterion.name}`}
                            className="sr-only"
                            checked={active}
                            onChange={() => setChoices({ ...choices, [criterion.name]: index })}
                          />
                          {level.label}
                          <span className="ml-1 text-ink-600">({level.score})</span>
                        </label>
                      )
                    })}
                  </div>
                  {choices[criterion.name] !== undefined && (
                    <p className="mt-1 text-[12px] text-ink-600">
                      {result.levels[choices[criterion.name]]?.descriptor}
                    </p>
                  )}
                </fieldset>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Rubric table</h3>
            <div className="mt-1">
              <DataTable
                head={['Criterion', 'Weight', ...result.levels.map((level) => `${level.label} (${level.score})`)]}
                rows={result.criteria.map((criterion) => [
                  criterion.name,
                  `${criterion.weight}%`,
                  ...result.levels.map((level) => level.descriptor),
                ])}
              />
            </div>
          </div>

          <Note tone="blue">
            The band total is each criterion's weight multiplied by the level score over the top score, rescaled to
            100%. The grade comes from the standard bands: A 90+, B 80+, C 70+, D 60+, F below.
          </Note>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy rubric" size="sm" />
            <DownloadButton value={result.text} filename="rubric.txt" label="Download rubric" size="sm" />
          </div>
        </div>
      }
    />
  )
}
