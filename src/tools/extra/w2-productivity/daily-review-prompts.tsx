import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { buildReview, parseLog } from './lib-review'
import { Note, Tag, TextAreaField } from './ui'

const SAMPLE_LOG = [
  'Shipped the pricing page rewrite',
  'Pair-programmed with Priya on the billing bug',
  'Wrote the launch email draft',
  '! Waiting on legal to approve the new terms',
  '? Should the free tier launch before the annual plan',
  'Customer call with Northwind',
].join('\n')

/**
 * Build an end-of-day review from what you actually did today.
 *
 * The prompts are a fixed set of six. Four are filled in from the list you
 * typed — your own words, counted and sorted — and two are deliberately left
 * blank because only you know the answer.
 */
export default function DailyReviewPrompts({ tool }: ToolComponentProps) {
  void tool

  const [logText, setLogText] = useState(SAMPLE_LOG)
  const [answers, setAnswers] = useState<Record<string, string>>({})

  const items = useMemo(() => parseLog(logText), [logText])
  const review = useMemo(() => buildReview(items), [items])

  const summary = useMemo(() => {
    const lines = [review.summary]
    for (const prompt of review.prompts) {
      if (!prompt.filled) continue
      const extra = answers[prompt.title]
      if (extra && extra.trim()) {
        lines.push('', `${prompt.title}:`, extra.trim())
      }
    }
    return lines.join('\n')
  }, [review, answers])

  const setAnswer = (title: string, value: string) => {
    setAnswers((current) => ({ ...current, [title]: value }))
  }

  const reset = () => {
    setLogText('')
    setAnswers({})
  }

  return (
    <ToolShell
      inputTitle="What you did today"
      outputTitle="Review"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <TextAreaField
            label="One thing per line"
            value={logText}
            onChange={setLogText}
            rows={12}
            placeholder="Shipped the pricing page rewrite"
            hint="Start a line with ! for something blocked, or ? for an open question."
          />

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Clear log
            </Button>
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Logged" value={review.count} tone="yellow" hint="items" />
            <StatBox label="Done" value={review.done.length} tone="mint" />
            <StatBox label="Blocked" value={review.blocked.length} tone="coral" />
            <StatBox label="Questions" value={review.questions.length} tone="blue" />
          </StatRow>

          {review.count === 0 ? (
            <Note tone="blue">
              Add what you did on the left and the review will be filled in from it.
            </Note>
          ) : (
            <>
              {review.prompts.map((prompt) => (
                <section key={prompt.title} className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2 font-display text-sm font-bold">
                    {prompt.title}
                    {prompt.filled ? (
                      <Tag tone="mint">filled from your log</Tag>
                    ) : (
                      <Tag tone="coral">write this yourself</Tag>
                    )}
                  </h3>
                  <p className="mt-0.5 text-[13px] font-medium">{prompt.question}</p>

                  {prompt.filled ? (
                    <div className="mt-1 whitespace-pre-wrap break-words border-2 border-ink bg-card px-3 py-2 font-mono text-[13px]">
                      {prompt.answer || <span className="text-ink-400">Nothing logged for this.</span>}
                    </div>
                  ) : null}

                  <label className="label mt-2" htmlFor={`prod-review-${prompt.title}`}>
                    {prompt.title} — your answer
                  </label>
                  <textarea
                    id={`prod-review-${prompt.title}`}
                    className="textarea"
                    rows={3}
                    value={answers[prompt.title] ?? ''}
                    onChange={(event) => setAnswer(prompt.title, event.target.value)}
                    placeholder="Type your answer here…"
                  />
                  <p className="hint mt-1">{prompt.hint}</p>
                </section>
              ))}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={summary} label="Copy review" size="sm" />
                <DownloadButton value={summary} filename="daily-review.md" label="Download" size="sm" />
              </div>

              <p className="hint">
                Every filled-in line is either your own text or a count taken from it. This summary was
                assembled by a template from the list you typed — no AI wrote it, and nothing leaves this
                tab.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
