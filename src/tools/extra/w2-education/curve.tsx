import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DEFAULT_BANDS, applyCurve, gradeDistribution } from './lib'
import type { CurveMethod } from './lib'
import { DataTable, Field, Meter, Note, Select, Tag, TextAreaField } from './ui'

const SAMPLE = `64, 71, 78, 55, 82, 69, 90, 73, 60, 85, 67, 76, 49, 88, 62, 80`

const METHOD_OPTIONS: { value: CurveMethod; label: string }[] = [
  { value: 'add', label: 'Add N points' },
  { value: 'percent-of-top', label: 'Percentage of top score' },
  { value: 'z-score', label: 'Z-score (mean and spread)' },
]

/** Parse a list of scores separated by commas, spaces or newlines. */
function parseScores(text: string): { scores: number[]; rejected: string[] } {
  const scores: number[] = []
  const rejected: string[] = []
  for (const token of text.split(/[\s,;]+/)) {
    const trimmed = token.trim()
    if (trimmed.length === 0) continue
    const value = Number(trimmed)
    if (Number.isFinite(value)) scores.push(value)
    else rejected.push(trimmed)
  }
  return { scores, rejected }
}

/**
 * Grade curve calculator.
 *
 * Applies an add-N, percentage-of-top-score or z-score curve to a set of
 * results and shows the grade distribution before and after.
 */
export default function GradeCurveCalculator({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [method, setMethod] = useState<CurveMethod>('add')
  const [maxScore, setMaxScore] = useState('100')
  const [addPoints, setAddPoints] = useState('5')
  const [topPercent, setTopPercent] = useState('90')
  const [targetMean, setTargetMean] = useState('75')
  const [targetSd, setTargetSd] = useState('12')

  const result = useMemo(() => {
    const parsed = parseScores(text)
    if (parsed.scores.length === 0) {
      return { ok: false as const, error: 'Enter at least one score.' }
    }
    const max = Number(maxScore)
    if (!Number.isFinite(max) || max <= 0) {
      return { ok: false as const, error: 'The maximum score must be greater than zero.' }
    }
    if (parsed.scores.some((score) => score < 0 || score > max)) {
      return { ok: false as const, error: `Every score must be between 0 and ${max}.` }
    }

    const add = Number(addPoints)
    const percent = Number(topPercent)
    const meanTarget = Number(targetMean)
    const sdTarget = Number(targetSd)

    if (method === 'add' && (!Number.isFinite(add) || add < -max || add > max)) {
      return { ok: false as const, error: `The curve must be between ${-max} and ${max} points.` }
    }
    if (method === 'percent-of-top' && (!Number.isFinite(percent) || percent <= 0 || percent > 100)) {
      return { ok: false as const, error: 'The target percentage must be between 0 and 100.' }
    }
    if (method === 'z-score') {
      if (!Number.isFinite(meanTarget) || meanTarget < 0 || meanTarget > max) {
        return { ok: false as const, error: `The target mean must be between 0 and ${max}.` }
      }
      if (!Number.isFinite(sdTarget) || sdTarget <= 0) {
        return { ok: false as const, error: 'The target standard deviation must be greater than zero.' }
      }
    }

    const curve = applyCurve(parsed.scores, {
      method,
      addPoints: add,
      topPercent: percent,
      targetMean: meanTarget,
      targetSd: sdTarget,
      maxScore: max,
    })

    const before = gradeDistribution(parsed.scores, max, DEFAULT_BANDS)
    const after = gradeDistribution(curve.curved, max, DEFAULT_BANDS)

    const rows = parsed.scores.map((score, index) => ({
      score,
      curved: curve.curved[index],
      change: curve.curved[index] - score,
      capped: curve.capped[index],
    }))

    const lines: string[] = [
      `GRADE CURVE — ${METHOD_OPTIONS.find((option) => option.value === method)?.label ?? method}`,
      `Scores: ${parsed.scores.length}   Max: ${max}`,
      '',
      'Before → after:',
      ...rows.map((row) => `${row.score} → ${Math.round(row.curved * 10) / 10} (${row.change >= 0 ? '+' : ''}${Math.round(row.change * 10) / 10})`),
      '',
      'Distribution before:',
      ...before.map((band) => `  ${band.label}: ${band.count} (${Math.round(band.share)}%)`),
      'Distribution after:',
      ...after.map((band) => `  ${band.label}: ${band.count} (${Math.round(band.share)}%)`),
    ]

    return {
      ok: true as const,
      error: null,
      scores: parsed.scores,
      rejected: parsed.rejected,
      curve,
      before,
      after,
      rows,
      text: lines.join('\n'),
    }
  }, [text, method, maxScore, addPoints, topPercent, targetMean, targetSd])

  const reset = () => {
    setText(SAMPLE)
    setMethod('add')
    setMaxScore('100')
    setAddPoints('5')
    setTopPercent('90')
    setTargetMean('75')
    setTargetSd('12')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Scores"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the curve will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const max = Number(maxScore)
  const cappedCount = result.curve.capped.filter(Boolean).length

  return (
    <ToolShell
      inputTitle="Scores"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Scores"
            value={text}
            onChange={setText}
            rows={5}
            placeholder="64, 71, 78, 55"
            hint="Separate with commas, spaces or new lines."
          />
          <Select
            label="Curve method"
            value={method}
            onChange={(value) => setMethod(value as CurveMethod)}
            options={METHOD_OPTIONS}
          />
          <Field
            label="Maximum score"
            value={maxScore}
            onChange={setMaxScore}
            type="number"
            min={1}
            hint="Curved scores are capped at this mark."
          />
          {method === 'add' && (
            <Field
              label="Points to add"
              value={addPoints}
              onChange={setAddPoints}
              type="number"
              step="any"
              hint="Use a negative number to subtract."
            />
          )}
          {method === 'percent-of-top' && (
            <Field
              label="Top score becomes (% of max)"
              value={topPercent}
              onChange={setTopPercent}
              type="number"
              step="any"
              hint="Every score is rescaled so the top one lands here."
            />
          )}
          {method === 'z-score' && (
            <>
              <Field
                label="Target mean"
                value={targetMean}
                onChange={setTargetMean}
                type="number"
                step="any"
              />
              <Field
                label="Target standard deviation"
                value={targetSd}
                onChange={setTargetSd}
                type="number"
                step="any"
                hint="How spread out the curved results should be."
              />
            </>
          )}
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Scores" value={result.scores.length} tone="yellow" />
            <StatBox
              label="Mean"
              value={`${Math.round(result.curve.after.mean * 10) / 10}`}
              tone="mint"
              hint={`was ${Math.round(result.curve.before.mean * 10) / 10}`}
            />
            <StatBox
              label="Spread (SD)"
              value={Math.round(result.curve.after.sd * 10) / 10}
              tone="blue"
              hint={`was ${Math.round(result.curve.before.sd * 10) / 10}`}
            />
            <StatBox
              label={`Capped at ${max}`}
              value={cappedCount}
              tone="coral"
              hint="scores pushed to the max"
            />
          </StatRow>

          {result.rejected.length > 0 && (
            <Note tone="coral">
              These entries were not numbers and were skipped: {result.rejected.join(', ')}.
            </Note>
          )}

          {method === 'percent-of-top' && (
            <Note tone="blue">
              Every score was multiplied by {Math.round(result.curve.scaleFactor * 1000) / 1000} so the top score
              becomes {topPercent}% of {max}.
            </Note>
          )}
          {method === 'z-score' && (
            <Note tone="blue">
              The scores were centred on their mean and stretched to a standard deviation of {targetSd}, then
              shifted to a mean of {targetMean}.
            </Note>
          )}

          <div>
            <h3 className="font-display text-sm font-bold">Grade distribution</h3>
            <div className="mt-1 flex flex-col gap-1">
              {result.before.map((band, index) => {
                const afterBand = result.after[index]
                return (
                  <div key={band.label}>
                    <div className="flex flex-wrap justify-between gap-2 text-[13px]">
                      <span className="font-mono font-bold">
                        {band.label} — {band.count} → {afterBand.count} students
                      </span>
                      <span className="font-mono text-ink-600">
                        {Math.round(band.share)}% → {Math.round(afterBand.share)}%
                      </span>
                    </div>
                    <Meter
                      value={afterBand.count}
                      max={Math.max(result.scores.length, 1)}
                      tone={band.label === 'F' ? 'coral' : 'mint'}
                      label={`${band.label} band after the curve`}
                    />
                  </div>
                )
              })}
            </div>
            <p className="hint mt-1">
              Bands: {DEFAULT_BANDS.map((band) => `${band.label} ${band.min}+`).join(', ')}, as a percentage of {max}.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Score by score</h3>
            <div className="mt-1">
              <DataTable
                head={['Before', 'After', 'Change', 'Capped']}
                align={['right', 'right', 'right', 'left']}
                rows={result.rows.map((row) => [
                  row.score,
                  Math.round(row.curved * 10) / 10,
                  `${row.change >= 0 ? '+' : ''}${Math.round(row.change * 10) / 10}`,
                  row.capped ? 'yes' : 'no',
                ])}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy report" size="sm" />
            <DownloadButton value={result.text} filename="grade-curve.txt" label="Download report" size="sm" />
          </div>
          <Tag tone="yellow">Bands: A 90+, B 80+, C 70+, D 60+, F below</Tag>
        </div>
      }
    />
  )
}
