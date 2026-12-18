import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SelectField, StepLine, SubHead, TableWrap } from './ui'

interface Assignment {
  id: number
  name: string
  weight: string
  score: string
}

interface ScaleEntry {
  letter: string
  points: number
}

/** Percentage cut-offs used to turn a weighted percentage into a letter. */
const CUTOFFS: { letter: string; min: number }[] = [
  { letter: 'A', min: 93 },
  { letter: 'A-', min: 90 },
  { letter: 'B+', min: 87 },
  { letter: 'B', min: 83 },
  { letter: 'B-', min: 80 },
  { letter: 'C+', min: 77 },
  { letter: 'C', min: 73 },
  { letter: 'C-', min: 70 },
  { letter: 'D+', min: 67 },
  { letter: 'D', min: 60 },
  { letter: 'F', min: 0 },
]

const SCALE_40: ScaleEntry[] = [
  { letter: 'A', points: 4.0 },
  { letter: 'A-', points: 3.7 },
  { letter: 'B+', points: 3.3 },
  { letter: 'B', points: 3.0 },
  { letter: 'B-', points: 2.7 },
  { letter: 'C+', points: 2.3 },
  { letter: 'C', points: 2.0 },
  { letter: 'C-', points: 1.7 },
  { letter: 'D+', points: 1.3 },
  { letter: 'D', points: 1.0 },
  { letter: 'F', points: 0 },
]

const SCALE_43: ScaleEntry[] = [
  { letter: 'A', points: 4.3 },
  { letter: 'A-', points: 4.0 },
  { letter: 'B+', points: 3.7 },
  { letter: 'B', points: 3.3 },
  { letter: 'B-', points: 3.0 },
  { letter: 'C+', points: 2.7 },
  { letter: 'C', points: 2.3 },
  { letter: 'C-', points: 1.7 },
  { letter: 'D+', points: 1.3 },
  { letter: 'D', points: 1.0 },
  { letter: 'D-', points: 0.7 },
  { letter: 'F', points: 0 },
]

const SCALE_40_SIMPLE: ScaleEntry[] = [
  { letter: 'A', points: 4.0 },
  { letter: 'B', points: 3.0 },
  { letter: 'C', points: 2.0 },
  { letter: 'D', points: 1.0 },
  { letter: 'F', points: 0 },
]

const SCALE_50: ScaleEntry[] = [
  { letter: 'A', points: 5.0 },
  { letter: 'A-', points: 4.7 },
  { letter: 'B+', points: 4.3 },
  { letter: 'B', points: 4.0 },
  { letter: 'B-', points: 3.7 },
  { letter: 'C+', points: 3.3 },
  { letter: 'C', points: 3.0 },
  { letter: 'C-', points: 2.7 },
  { letter: 'D+', points: 2.3 },
  { letter: 'D', points: 2.0 },
  { letter: 'D-', points: 1.7 },
  { letter: 'F', points: 0 },
]

const SCALE_OPTIONS = [
  { value: '4.0', label: '4.0 scale (A=4.0, A-=3.7, B+=3.3 …)' },
  { value: '4.3', label: '4.3 weighted scale (A=4.3, A-=4.0 …)' },
  { value: '4.0-simple', label: '4.0 scale, no +/- (A=4, B=3, C=2 …)' },
  { value: '5.0', label: '5.0 scale (A=5.0, A-=4.7 …)' },
  { value: 'custom', label: 'Custom scale (typed below)' },
]

/** Parse a custom scale such as "A=4.0, A-=3.7, B=3.0, F=0". */
export function parseCustomScale(text: string): ScaleEntry[] {
  const entries: ScaleEntry[] = []
  for (const chunk of text.split(',')) {
    const [letter, points] = chunk.split('=')
    if (!letter || points === undefined) continue
    const value = Number(points)
    if (!Number.isFinite(value)) continue
    entries.push({ letter: letter.trim().toUpperCase(), points: value })
  }
  return entries
}

function scaleFor(key: string, custom: string): ScaleEntry[] {
  switch (key) {
    case '4.3':
      return SCALE_43
    case '4.0-simple':
      return SCALE_40_SIMPLE
    case '5.0':
      return SCALE_50
    case 'custom':
      return parseCustomScale(custom)
    default:
      return SCALE_40
  }
}

function letterFor(percent: number): string {
  for (const cutoff of CUTOFFS) {
    if (percent >= cutoff.min) return cutoff.letter
  }
  return 'F'
}

function pointsFor(letter: string, scale: ScaleEntry[]): number {
  const exact = scale.find((entry) => entry.letter === letter)
  if (exact) return exact.points
  // Fall back to the closest lower grade that the scale does know about.
  const index = CUTOFFS.findIndex((cutoff) => cutoff.letter === letter)
  for (let i = index + 1; i < CUTOFFS.length; i += 1) {
    const match = scale.find((entry) => entry.letter === CUTOFFS[i].letter)
    if (match) return match.points
  }
  return 0
}

function formatNumber(value: number, decimals = 2): string {
  const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals
  return Number.isFinite(rounded) ? String(rounded) : '—'
}

let nextId = 1
function blankAssignment(): Assignment {
  nextId += 1
  return { id: nextId, name: '', weight: '', score: '' }
}

export default function GradeCalculator(_props: ToolComponentProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([
    { id: 1, name: 'Midterm exam', weight: '30', score: '84' },
    { id: 2, name: 'Homework', weight: '20', score: '92' },
    { id: 3, name: 'Final exam', weight: '50', score: '' },
  ])
  const [scaleKey, setScaleKey] = useState('4.0')
  const [customScale, setCustomScale] = useState('A=4.0, A-=3.7, B+=3.3, B=3.0, F=0')
  const [targetLetter, setTargetLetter] = useState('B+')
  const [remainingWeight, setRemainingWeight] = useState('25')

  const scale = useMemo(() => scaleFor(scaleKey, customScale), [scaleKey, customScale])

  const update = (id: number, patch: Partial<Assignment>) => {
    setAssignments((previous) =>
      previous.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const analysis = useMemo(() => {
    const errors: string[] = []
    const rows = assignments.map((assignment) => {
      const weight = Number(assignment.weight)
      const score = assignment.score.trim() === '' ? null : Number(assignment.score)
      if (assignment.weight.trim() === '' || !Number.isFinite(weight)) {
        errors.push(`"${assignment.name || 'Untitled'}" needs a numeric weight.`)
      }
      if (weight < 0 || weight > 100) {
        errors.push(`"${assignment.name || 'Untitled'}" has a weight outside 0–100.`)
      }
      if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
        errors.push(`"${assignment.name || 'Untitled'}" has a score outside 0–100.`)
      }
      return { assignment, weight, score }
    })

    const graded = rows.filter(
      (row) => row.score !== null && Number.isFinite(row.weight) && row.weight >= 0,
    )
    const gradedWeight = graded.reduce((total, row) => total + row.weight, 0)
    const earned = graded.reduce((total, row) => total + (row.weight * (row.score ?? 0)) / 100, 0)
    const totalWeight = rows.reduce(
      (total, row) => total + (Number.isFinite(row.weight) && row.weight >= 0 ? row.weight : 0),
      0,
    )

    const overall = gradedWeight > 0 ? (earned / gradedWeight) * 100 : null
    const letter = overall === null ? null : letterFor(overall)
    const gpaPoints = letter === null ? null : pointsFor(letter, scale)

    const weightedGpa =
      gradedWeight > 0
        ? graded.reduce(
            (total, row) => total + (row.weight * pointsFor(letterFor(row.score ?? 0), scale)) / 100,
            0,
          ) / (gradedWeight / 100)
        : null

    // Target maths.
    const targetCutoff = CUTOFFS.find((cutoff) => cutoff.letter === targetLetter)
    const targetPercent = targetCutoff ? targetCutoff.min : 0
    const rw = Number(remainingWeight)
    const hasRemaining = remainingWeight.trim() !== '' && Number.isFinite(rw) && rw > 0

    let neededRaw: number | null = null
    if (overall !== null && hasRemaining && gradedWeight + rw > 0) {
      neededRaw = ((targetPercent * (gradedWeight + rw)) / 100 - earned) * (100 / rw)
    }

    return {
      errors,
      rows,
      gradedWeight,
      earned,
      totalWeight,
      overall,
      letter,
      gpaPoints,
      weightedGpa,
      targetPercent,
      targetLetter,
      hasRemaining,
      remainingWeightValue: rw,
      neededRaw,
      neededLabel:
        neededRaw === null
          ? ''
          : neededRaw > 100
            ? 'Not possible — you would need more than 100%.'
            : neededRaw < 0
              ? 'Already met — the graded work is above the target.'
              : 'Possible — keep this score on the remaining work.',
    }
  }, [assignments, scale, targetLetter, remainingWeight])

  const report = useMemo(() => {
    const lines = [
      `Overall: ${analysis.overall === null ? 'no graded work yet' : `${formatNumber(analysis.overall)}%`}`,
      `Letter grade: ${analysis.letter ?? '—'}`,
      `GPA points: ${analysis.gpaPoints === null ? '—' : formatNumber(analysis.gpaPoints)}`,
      `Weighted GPA: ${analysis.weightedGpa === null ? '—' : formatNumber(analysis.weightedGpa)}`,
      `Graded weight: ${formatNumber(analysis.gradedWeight)}% of ${formatNumber(analysis.totalWeight)}% listed`,
    ]
    if (analysis.neededRaw !== null) {
      lines.push(
        `Score needed on the remaining ${formatNumber(analysis.remainingWeightValue)}% to reach ${analysis.targetLetter} (${analysis.targetPercent}%): ${formatNumber(analysis.neededRaw)}%`,
      )
    }
    return lines.join('\n')
  }, [analysis])

  return (
    <ToolShell
      inputTitle="Assignments"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="flex flex-col gap-2">
            {assignments.map((assignment, index) => (
              <div
                key={assignment.id}
                className="flex flex-col gap-2 border-2 border-ink bg-card p-3 sm:flex-row sm:items-end"
              >
                <div className="min-w-0 flex-1">
                  <Field
                    label={`Assignment ${index + 1} name`}
                    value={assignment.name}
                    onChange={(value) => update(assignment.id, { name: value })}
                    placeholder="Midterm exam"
                  />
                </div>
                <div className="w-full sm:w-28">
                  <Field
                    label="Weight %"
                    value={assignment.weight}
                    onChange={(value) => update(assignment.id, { weight: value })}
                    type="number"
                    min={0}
                    max={100}
                  />
                </div>
                <div className="w-full sm:w-28">
                  <Field
                    label="Score %"
                    value={assignment.score}
                    onChange={(value) => update(assignment.id, { score: value })}
                    type="number"
                    min={0}
                    max={100}
                    placeholder="—"
                  />
                </div>
                <IconButton
                  label={`Remove assignment ${index + 1}`}
                  variant="danger"
                  onClick={() =>
                    setAssignments((previous) => previous.filter((item) => item.id !== assignment.id))
                  }
                >
                  ×
                </IconButton>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setAssignments((previous) => [...previous, blankAssignment()])}>
              Add assignment
            </Button>
            <Button
              variant="default"
              onClick={() =>
                setAssignments([
                  { id: 1, name: 'Midterm exam', weight: '30', score: '84' },
                  { id: 2, name: 'Homework', weight: '20', score: '92' },
                  { id: 3, name: 'Final exam', weight: '50', score: '' },
                ])
              }
            >
              Reset
            </Button>
          </div>

          <div className="rule" />

          <SelectField
            label="GPA scale"
            value={scaleKey}
            onChange={setScaleKey}
            options={SCALE_OPTIONS}
          />
          {scaleKey === 'custom' && (
            <Field
              label="Custom scale"
              value={customScale}
              onChange={setCustomScale}
              placeholder="A=4.0, A-=3.7, B+=3.3, B=3.0, F=0"
              hint="Comma-separated letter=points pairs."
            />
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Target letter grade"
              value={targetLetter}
              onChange={setTargetLetter}
              options={CUTOFFS.map((cutoff) => ({
                value: cutoff.letter,
                label: `${cutoff.letter} (${cutoff.min}%+)`,
              }))}
            />
            <Field
              label="Remaining assignment weight %"
              value={remainingWeight}
              onChange={setRemainingWeight}
              type="number"
              min={0}
              max={100}
              hint="The part of the course not yet graded."
            />
          </div>
        </>
      }
      output={
        <>
          {analysis.errors.length > 0 && (
            <ErrorState title="Check the assignment list" message={analysis.errors.join(' ')} />
          )}

          <StatRow>
            <StatBox
              label="Overall"
              value={analysis.overall === null ? '—' : `${formatNumber(analysis.overall)}%`}
              tone="yellow"
            />
            <StatBox label="Letter grade" value={analysis.letter ?? '—'} tone="blue" />
            <StatBox
              label="GPA points"
              value={analysis.gpaPoints === null ? '—' : formatNumber(analysis.gpaPoints)}
              tone="coral"
            />
            <StatBox
              label="Weighted GPA"
              value={analysis.weightedGpa === null ? '—' : formatNumber(analysis.weightedGpa)}
              tone="mint"
              hint="Average points per assignment"
            />
          </StatRow>

          <div className="border-2 border-ink bg-card p-4">
            <SubHead>Working</SubHead>
            <div className="mt-2 flex flex-col gap-2 font-mono text-[13px]">
              <StepLine>
                weighted so far = Σ(weight × score ÷ 100) ={' '}
                {formatNumber(analysis.earned, 3)} points out of {formatNumber(analysis.gradedWeight, 3)}%
              </StepLine>
              <StepLine>
                overall = {formatNumber(analysis.earned, 3)} ÷ {formatNumber(analysis.gradedWeight, 3)} × 100 ={' '}
                {analysis.overall === null ? '—' : `${formatNumber(analysis.overall)}%`}
              </StepLine>
              <StepLine>
                letter grade = {analysis.letter ?? '—'} (cut-offs: A 93, A- 90, B+ 87, B 83, B- 80, C+ 77, C 73, C-
                70, D+ 67, D 60, F 0)
              </StepLine>
              <StepLine>
                GPA points = {analysis.letter ?? '—'} → {analysis.gpaPoints === null ? '—' : formatNumber(analysis.gpaPoints)}{' '}
                on the {scaleKey === 'custom' ? 'custom' : scaleKey} scale
              </StepLine>
            </div>
          </div>

          {analysis.neededRaw !== null && (
            <div className="border-2 border-ink bg-accent-yellow/40 p-4">
              <SubHead>Score needed on the remaining work</SubHead>
              <p className="mt-2 font-display text-xl font-bold">
                {analysis.neededRaw > 100
                  ? 'Impossible'
                  : analysis.neededRaw < 0
                    ? 'Already achieved'
                    : `${formatNumber(analysis.neededRaw)}%`}
              </p>
              <p className="mt-1 text-sm text-ink-600">{analysis.neededLabel}</p>
              <div className="mt-3 flex flex-col gap-2 font-mono text-[13px]">
                <StepLine>
                  needed = (target × (graded weight + remaining weight) ÷ 100 − weighted so far) ÷ remaining weight × 100
                </StepLine>
                <StepLine>
                  = ({analysis.targetPercent} × ({formatNumber(analysis.gradedWeight)} +{' '}
                  {formatNumber(analysis.remainingWeightValue)}) ÷ 100 − {formatNumber(analysis.earned, 3)}) ÷{' '}
                  {formatNumber(analysis.remainingWeightValue)} × 100 ={' '}
                  {formatNumber(analysis.neededRaw)}%
                </StepLine>
              </div>
              <p className="mt-2 text-xs text-ink-600">
                Target {analysis.targetLetter} means at least {analysis.targetPercent}%. Anything above 100% is not
                achievable, so the target is unreachable.
              </p>
            </div>
          )}

          <div>
            <SubHead>Assignments</SubHead>
            <TableWrap className="mt-2">
              <thead>
                <tr className="border-b-2 border-ink text-left">
                  <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Assignment</th>
                  <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Weight</th>
                  <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Score</th>
                  <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Letter</th>
                  <th className="py-1.5 font-display text-xs uppercase tracking-wide">Points</th>
                </tr>
              </thead>
              <tbody>
                {analysis.rows.map((row) => (
                  <tr key={row.assignment.id} className="border-b border-ink-200">
                    <td className="py-1 pr-3">{row.assignment.name || 'Untitled'}</td>
                    <td className="py-1 pr-3 font-mono">{row.weight || '—'}{row.weight ? '%' : ''}</td>
                    <td className="py-1 pr-3 font-mono">
                      {row.score === null ? 'not graded' : `${formatNumber(row.score)}%`}
                    </td>
                    <td className="py-1 pr-3 font-display font-bold">
                      {row.score === null ? '—' : letterFor(row.score)}
                    </td>
                    <td className="py-1 font-mono">
                      {row.score === null ? '—' : formatNumber(pointsFor(letterFor(row.score), scale))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            {analysis.totalWeight !== 100 && (
              <p className="hint mt-2">
                The weights you listed add up to {formatNumber(analysis.totalWeight)}%, not 100%. The overall grade is
                still computed from the graded work only, so adjust the weights to match your course.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy result" size="sm" />
            <DownloadButton value={report} filename="grade.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}
