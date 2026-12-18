import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { buildDistractors } from './lib-cards'
import type { Distractor } from './lib-cards'
import { DataTable, Field, Note, Tag, TextAreaField } from './ui'

const KIND_LABEL: Record<Distractor['kind'], string> = {
  numeric: 'Numeric',
  spelling: 'Near-miss',
  negation: 'Negation',
  trap: 'Structural',
  custom: 'Yours',
}

const KIND_TONE: Record<Distractor['kind'], 'neutral' | 'yellow' | 'blue' | 'coral' | 'mint'> = {
  numeric: 'blue',
  spelling: 'mint',
  negation: 'yellow',
  trap: 'coral',
  custom: 'neutral',
}

/**
 * Multiple-choice distractor generator.
 *
 * Wrong options are built by rules — numeric perturbation, spelling
 * near-misses and structural traps — and then scored for how obvious they
 * are. Nothing is written by a model; the UI says so.
 */
export default function DistractorGenerator({ tool }: ToolComponentProps) {
  const [question, setQuestion] = useState('Which organelle produces most of the ATP in a eukaryotic cell?')
  const [answer, setAnswer] = useState('The mitochondrion')
  const [count, setCount] = useState('3')
  const [own, setOwn] = useState('')

  const result = useMemo(() => {
    if (question.trim().length === 0) {
      return { ok: false as const, error: 'Type the question the options belong to.' }
    }
    if (answer.trim().length === 0) {
      return { ok: false as const, error: 'Type the correct answer so the distractors can be built around it.' }
    }
    const wanted = Number(count)
    if (!Number.isFinite(wanted) || wanted < 1 || wanted > 12) {
      return { ok: false as const, error: 'Choose between 1 and 12 distractors.' }
    }

    const ownOptions = own
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    const report = buildDistractors(question, answer, wanted, ownOptions)

    const lines: string[] = [`Question: ${question.trim()}`, `Correct answer: ${answer.trim()}`, '', 'Options:']
    for (const item of report.distractors) {
      const mark = report.recommended.includes(item) ? '[recommended]' : item.tooObvious ? '[too obvious]' : '[usable]    '
      lines.push(`${mark} ${item.text}`)
      for (const reason of item.reasons) lines.push(`    - ${reason}`)
    }

    return {
      ok: true as const,
      error: null,
      report,
      ownCount: ownOptions.length,
      text: lines.join('\n'),
    }
  }, [question, answer, count, own])

  const reset = () => {
    setQuestion('Which organelle produces most of the ATP in a eukaryotic cell?')
    setAnswer('The mitochondrion')
    setCount('3')
    setOwn('')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Question"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the options will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const usable = result.report.distractors.filter((item) => !item.tooObvious)
  const recommended = result.report.recommended

  return (
    <ToolShell
      inputTitle="Question"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Question"
            value={question}
            onChange={setQuestion}
            rows={3}
            hint="The distractors are judged against the wording of the question."
          />
          <Field
            label="Correct answer"
            value={answer}
            onChange={setAnswer}
            hint="Numbers and key words in this answer drive the generated options."
          />
          <Field
            label="How many distractors to recommend"
            value={count}
            onChange={setCount}
            type="number"
            min={1}
            max={12}
          />
          <TextAreaField
            label="Your own wrong options (optional)"
            value={own}
            onChange={setOwn}
            rows={4}
            placeholder={'The ribosome\nThe nucleus'}
            hint="One per line. Your options are scored with exactly the same rules."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Options built" value={result.report.distractors.length} tone="yellow" />
            <StatBox label="Usable" value={usable.length} tone="mint" hint="not obviously wrong" />
            <StatBox label="Flagged" value={result.report.flagged} tone="coral" hint="too easy to spot" />
            <StatBox label="Yours" value={result.ownCount} tone="blue" hint="checked too" />
          </StatRow>

          <Note tone="blue">
            Options are built by rules, not by a model: numbers are perturbed by fixed percentages, key words get
            spelling near-misses and negations, and a couple of structural traps are added. The obviousness score
            comes from giveaway phrases, leaked answers, odd length and how far a number has drifted.
          </Note>

          {recommended.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold">Recommended options</h3>
              <p className="hint mt-1">The most convincing wrong answers, ready to use.</p>
              <ul className="mt-1 flex flex-col gap-2">
                {recommended.map((item, index) => (
                  <li key={`rec-${item.text}-${index}`} className="border-2 border-ink bg-accent-mint/25 p-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="min-w-0 break-words font-mono text-[13px] font-bold">{item.text}</span>
                      <div className="flex flex-wrap items-center gap-1">
                        <Tag tone={KIND_TONE[item.kind]}>{KIND_LABEL[item.kind]}</Tag>
                        <Tag tone="mint">Obviousness {item.obviousness}/100</Tag>
                      </div>
                    </div>
                    {item.reasons.length > 0 && (
                      <ul className="mt-1 flex flex-col gap-0.5">
                        {item.reasons.map((reason, reasonIndex) => (
                          <li key={reasonIndex} className="text-[12px] text-ink-600">
                            — {reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="font-display text-sm font-bold">Every option, including the too-obvious ones</h3>
            {result.report.distractors.length === 0 ? (
              <p className="mt-1 text-sm text-ink-600">
                No options could be built — try a longer answer with a key word in it.
              </p>
            ) : (
              <ul className="mt-1 flex flex-col gap-2">
                {result.report.distractors.map((item, index) => (
                  <li
                    key={`${item.text}-${index}`}
                    className={
                      item.tooObvious
                        ? 'border-2 border-ink bg-accent-coral/20 p-2'
                        : 'border-2 border-ink bg-card p-2'
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="min-w-0 break-words font-mono text-[13px] font-bold">{item.text}</span>
                      <div className="flex flex-wrap items-center gap-1">
                        <Tag tone={KIND_TONE[item.kind]}>{KIND_LABEL[item.kind]}</Tag>
                        <Tag tone={item.tooObvious ? 'coral' : 'mint'}>
                          {item.tooObvious ? 'Too obvious' : `Obviousness ${item.obviousness}/100`}
                        </Tag>
                      </div>
                    </div>
                    {item.reasons.length > 0 && (
                      <ul className="mt-1 flex flex-col gap-0.5">
                        {item.reasons.map((reason, reasonIndex) => (
                          <li key={reasonIndex} className="text-[12px] text-ink-600">
                            — {reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Full question</h3>
            <div className="mt-1">
              <DataTable
                head={['Option', 'Type', 'Obviousness', 'Verdict']}
                align={['left', 'left', 'right', 'left']}
                rows={[
                  [answer.trim(), 'Correct', 0, 'Key'],
                  ...result.report.distractors.map((item) => [
                    item.text,
                    KIND_LABEL[item.kind],
                    item.obviousness,
                    item.tooObvious ? 'Too obvious' : 'Usable',
                  ]),
                ]}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.text} label="Copy options" size="sm" />
            <DownloadButton value={result.text} filename="distractors.txt" label="Download options" size="sm" />
          </div>
        </div>
      }
    />
  )
}
