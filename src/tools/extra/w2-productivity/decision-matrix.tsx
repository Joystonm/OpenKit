import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { parseCriteria, parseOptions, scoreMatrix } from './lib-decision'
import { DataTable, Meter, Note, NumberField, Tag, TextAreaField } from './ui'

const SAMPLE_CRITERIA = [
  'Cost | 30',
  'Reliability | 25',
  'Ease of use | 20',
  'Support | 15',
  'Speed to launch | 10',
].join('\n')

const SAMPLE_OPTIONS = [
  'Vendor A | 6 | 8 | 9 | 7 | 5',
  'Vendor B | 9 | 6 | 6 | 9 | 8',
  'Build it ourselves | 3 | 9 | 7 | 4 | 2',
].join('\n')

/**
 * Score options against weighted criteria.
 *
 * Each criterion carries a weight, each option carries a score per criterion,
 * and the total is the sum of score × weight. The gap to the runner-up is
 * reported so a narrow win does not look like a landslide.
 */
export default function DecisionMatrix({ tool }: ToolComponentProps) {
  void tool

  const [criteriaText, setCriteriaText] = useState(SAMPLE_CRITERIA)
  const [optionsText, setOptionsText] = useState(SAMPLE_OPTIONS)
  const [maxScore, setMaxScore] = useState('10')

  const criteria = useMemo(() => parseCriteria(criteriaText), [criteriaText])
  const options = useMemo(
    () => parseOptions(optionsText, criteria.criteria.length),
    [optionsText, criteria.criteria.length],
  )

  const scale = Number(maxScore)
  const result = useMemo(() => {
    if (!Number.isFinite(scale) || scale <= 0) return null
    return scoreMatrix(criteria.criteria, options.options, scale)
  }, [criteria.criteria, options.options, scale])

  const plainText = useMemo(() => {
    if (!result) return ''
    const lines = [
      `Decision matrix — ${result.rows.length} options, ${criteria.criteria.length} criteria`,
      `Total weight: ${result.totalWeight}`,
      '',
      ...result.rows.map(
        (row) =>
          `${row.rank}. ${row.name} — ${row.total} points (${row.percent.toFixed(1)}% of the best possible)`,
      ),
      '',
      `Winner: ${result.winner?.name ?? 'none'}`,
      result.runnerUp
        ? `Runner-up: ${result.runnerUp.name} — gap ${result.gap} points (${result.gapPercent.toFixed(1)}%)`
        : 'No runner-up.',
    ]
    return lines.join('\n')
  }, [result, criteria.criteria.length])

  const reset = () => {
    setCriteriaText('')
    setOptionsText('')
    setMaxScore('10')
  }

  return (
    <ToolShell
      inputTitle="Matrix"
      outputTitle="Result"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <NumberField
            label="Highest score per criterion"
            value={maxScore}
            onChange={setMaxScore}
            step={1}
            min={1}
            hint="Used to turn totals into a percentage of the best possible score."
          />
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Criteria (criterion | weight)"
            value={criteriaText}
            onChange={setCriteriaText}
            rows={7}
            placeholder="Reliability | 30"
            hint="Weights do not have to add up to 100 — they are used as written."
          />

          <TextAreaField
            label={`Options (option | score | score…)`}
            value={optionsText}
            onChange={setOptionsText}
            rows={7}
            placeholder="Vendor A | 6 | 8 | 9 | 7 | 5"
            hint={`One score per criterion, in the order the criteria are listed — ${criteria.criteria.length} needed.`}
          />

          {criteria.invalid.length > 0 && (
            <ErrorState
              title="Some criteria could not be read"
              message={criteria.invalid.join(' ')}
              onRetry={reset}
            />
          )}

          {options.invalid.length > 0 && (
            <ErrorState
              title="Some options could not be read"
              message={options.invalid.join(' ')}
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
          {!result ? (
            <ErrorState
              title="Check the scale"
              message="The highest score must be a number above zero."
              onRetry={reset}
            />
          ) : result.rows.length === 0 ? (
            <Note tone="blue">
              Add at least one criterion and two options on the left and they will be scored here.
            </Note>
          ) : (
            <>
              <StatRow>
                <StatBox label="Winner" value={result.winner?.name ?? '—'} tone="mint" />
                <StatBox
                  label="Total"
                  value={result.winner ? result.winner.total : 0}
                  tone="yellow"
                  hint="weighted points"
                />
                <StatBox
                  label="Gap"
                  value={result.gap}
                  tone="coral"
                  hint={result.runnerUp ? `${result.gapPercent.toFixed(1)}% ahead of #2` : 'no runner-up'}
                />
                <StatBox label="Criteria" value={result.totalWeight} tone="blue" hint="total weight" />
              </StatRow>

              {result.closeCall && (
                <Note tone="yellow">
                  This is a close call — the winner is only {result.gapPercent.toFixed(1)}% ahead of{' '}
                  {result.runnerUp?.name}. Change a weight and see if the answer holds.
                </Note>
              )}

              {result.warnings.map((warning) => (
                <Note key={warning} tone="coral">
                  {warning}
                </Note>
              ))}

              <ol className="flex flex-col gap-1">
                {result.rows.map((row) => (
                  <li key={row.name} className="min-w-0 border-2 border-ink bg-card px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-display text-sm font-bold">
                        <span className="font-mono text-ink-400">{row.rank}.</span> {row.name}
                      </span>
                      <Tag tone={row.rank === 1 ? 'mint' : 'neutral'}>
                        {row.total} pts · {row.percent.toFixed(1)}%
                      </Tag>
                    </div>
                    <div className="mt-1">
                      <Meter
                        value={row.total}
                        max={result.maxPossible}
                        tone={row.rank === 1 ? 'mint' : 'blue'}
                        label={`${row.name} weighted score`}
                      />
                    </div>
                  </li>
                ))}
              </ol>

              <section className="min-w-0">
                <h3 className="font-display text-sm font-bold">Weighted breakdown</h3>
                <DataTable
                  head={['Option', 'Criterion', 'Weight', 'Score', 'Weighted']}
                  rows={result.rows.flatMap((row) =>
                    row.breakdown.map((entry) => [
                      row.name,
                      entry.criterion,
                      entry.weight,
                      entry.score,
                      entry.weighted,
                    ]),
                  )}
                  align={['left', 'left', 'right', 'right', 'right']}
                />
              </section>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainText} label="Copy result" size="sm" />
                <DownloadButton value={plainText} filename="decision-matrix.txt" label="Download" size="sm" />
              </div>

              <p className="hint">
                Totals are score × weight, added up — calculated in this tab, nothing leaves your browser.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
