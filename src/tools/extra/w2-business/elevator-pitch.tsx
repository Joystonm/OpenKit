import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import { estimatePitch, formatPercent, toNumber } from './helpers'
import { LiveRegion, Meter, NumberField, ResultBlock, TextAreaField, TextField } from './ui'

/**
 * Assemble a 30-second elevator pitch from the problem / solution / proof /
 * ask template, with a character budget per section.
 *
 * The tool assembles a template from what you type — it does not invent
 * claims, so the proof line is only as strong as the evidence you supply.
 */
export default function ElevatorPitchTool({ tool }: ToolComponentProps) {
  void tool

  const [product, setProduct] = useState('')
  const [problem, setProblem] = useState('')
  const [solution, setSolution] = useState('')
  const [proof, setProof] = useState('')
  const [ask, setAsk] = useState('')
  const [seconds, setSeconds] = useState('30')
  const [wpm, setWpm] = useState('140')

  const result = useMemo(
    () =>
      estimatePitch({
        product,
        problem,
        solution,
        proof,
        ask,
        seconds: toNumber(seconds, 30),
        wordsPerMinute: toNumber(wpm, 140),
      }),
    [product, problem, solution, proof, ask, seconds, wpm],
  )

  const reset = () => {
    setProduct('')
    setProblem('')
    setSolution('')
    setProof('')
    setAsk('')
    setSeconds('30')
    setWpm('140')
  }

  const lines = result.sections
    .filter((section) => section.filled)
    .map((section) => section.text)
    .join(' ')

  const budgetReport = result.sections
    .map(
      (section) =>
        `${section.label}: ${section.chars}/${section.budget} characters${
          section.over ? ` (${Math.abs(section.delta)} over)` : ''
        }`,
    )
    .join('\n')

  return (
    <ToolShell
      inputTitle="Your pitch"
      outputTitle="Assembled pitch"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            id="biz-pitch-product"
            label="Product or company"
            value={product}
            onChange={setProduct}
            placeholder="Acme Analytics"
            hint="Used only as a label in the report — it does not enter the script."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              id="biz-pitch-seconds"
              label="Target length (seconds)"
              value={seconds}
              onChange={setSeconds}
              min={5}
              max={300}
              hint="30 seconds is the classic elevator pitch."
            />
            <NumberField
              id="biz-pitch-wpm"
              label="Speaking pace (words per minute)"
              value={wpm}
              onChange={setWpm}
              min={60}
              max={260}
              hint="140 wpm is an average presentation pace."
            />
          </div>

          <TextAreaField
            id="biz-pitch-problem"
            label="Problem"
            value={problem}
            onChange={setProblem}
            rows={3}
            placeholder="Shop owners lose 10 hours a week reconciling paper invoices."
            hint="Who hurts, how much, and how often."
          />
          <TextAreaField
            id="biz-pitch-solution"
            label="Solution"
            value={solution}
            onChange={setSolution}
            rows={3}
            placeholder="Acme matches every invoice against the bank feed automatically."
            hint="What you do about it, in one line."
          />
          <TextAreaField
            id="biz-pitch-proof"
            label="Proof"
            value={proof}
            onChange={setProof}
            rows={3}
            placeholder="320 shops cut reconciliation time by 8 hours a week in 2025."
            hint="A number, a named customer, or a result. This is the line people remember."
          />
          <TextAreaField
            id="biz-pitch-ask"
            label="Ask"
            value={ask}
            onChange={setAsk}
            rows={2}
            placeholder="I am looking for three pilot shops in Manchester."
            hint="One specific next step."
          />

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
        <LiveRegion>
          <StatRow>
            <StatBox
              label="Characters"
              value={result.totalChars}
              tone="yellow"
              hint={`budget ${result.totalBudget}`}
            />
            <StatBox
              label="Words"
              value={result.wordCount}
              tone="blue"
              hint={`target ${result.targetWords}`}
            />
            <StatBox
              label="Speaking time"
              value={`${result.estimatedSeconds}s`}
              tone="mint"
              hint={`target ${toNumber(seconds, 30)}s`}
            />
            <StatBox label="Fit" value={result.verdict} tone="coral" />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Budget used</div>
            <Meter
              value={result.totalChars}
              max={result.totalBudget}
              label="Characters used against budget"
              tone={result.verdict === 'too long' ? 'coral' : result.verdict === 'too short' ? 'blue' : 'mint'}
            />
            <p className="hint mt-1">
              {result.totalChars} of {result.totalBudget} characters ({formatPercent(
                result.totalBudget > 0 ? (result.totalChars / result.totalBudget) * 100 : 0,
              )}).
            </p>
          </div>

          <ResultBlock label="Your 30-second script" tone="mint">
            {lines || 'Fill in at least one section to see the assembled pitch.'}
          </ResultBlock>

          <div className="min-w-0">
            <div className="label">Section budgets</div>
            <ul className="flex flex-col gap-2">
              {result.sections.map((section) => (
                <li key={section.key} className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-display font-bold uppercase tracking-wide">{section.label}</span>
                    <span className="font-mono text-ink-600">
                      {section.chars}/{section.budget}
                      {section.over ? ` · ${Math.abs(section.delta)} over` : ''}
                      {section.filled ? '' : ' · empty'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <Meter
                      value={section.chars}
                      max={section.budget}
                      label={`${section.label} characters against budget`}
                      tone={section.over ? 'coral' : 'yellow'}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={lines} label="Copy script" size="sm" />
            <CopyButton value={budgetReport} label="Copy budget report" size="sm" />
          </div>

          <p className="hint">
            This tool assembles the four-part template you filled in — it does not write claims for
            you. Every number in the pitch has to come from your own evidence.
          </p>
        </LiveRegion>
      }
    />
  )
}
