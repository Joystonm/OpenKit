import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { analyseReadability } from '@/utils/text'
import {
  ABSTRACT_ELEMENTS,
  ABSTRACT_LIMITS,
  analyseAbstract,
  formatAbstract,
} from './cfp-abstract-utils'

/**
 * CFP Abstract Helper — checks a talk abstract before you submit it.
 *
 * The checks are local heuristics: word count against the limit, the pieces a
 * reviewer scans for, sentence length and readability. Nothing is uploaded and
 * nothing is sent to a service.
 */

const SAMPLE = `Teams that write documentation usually treat it as a chore that gets done after the code. We built a tool that turns the commit history into a first draft of the README, and we evaluated it on 40 open-source repositories.

The generated drafts were rated useful by 31 of 40 maintainers, and the median time to a reviewed README fell from 6 hours to 45 minutes. In this talk you will learn where the tool breaks down, and what we changed after the first three months of use.`

export default function CfpAbstractHelperTool(_props: ToolComponentProps) {
  const [title, setTitle] = useState('Writing the README you wish you had written')
  const [body, setBody] = useState(SAMPLE)
  const [limit, setLimit] = useState(250)
  const [includeTitle, setIncludeTitle] = useState(true)

  const analysis = useMemo(() => analyseAbstract(body, limit), [body, limit])
  const readability = useMemo(() => analyseReadability(body), [body])
  const output = useMemo(() => formatAbstract(title, body, includeTitle), [body, includeTitle, title])

  return (
    <ToolShell
      inputTitle="Abstract"
      outputTitle="Review"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div>
            <label className="label" htmlFor="cfp-limit">
              Word limit
            </label>
            <select
              id="cfp-limit"
              className="select"
              value={limit}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              {ABSTRACT_LIMITS.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              {ABSTRACT_LIMITS.find((entry) => entry.value === limit)?.hint}
            </p>
          </div>
          <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#171717]"
              checked={includeTitle}
              onChange={(event) => setIncludeTitle(event.target.checked)}
            />
            Include the title in the copy
          </label>
        </div>
      }
      input={
        <>
          <div>
            <label className="label" htmlFor="cfp-title">
              Talk title
            </label>
            <input
              id="cfp-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What the talk is about"
            />
          </div>
          <div>
            <label className="label" htmlFor="cfp-body">
              Abstract
            </label>
            <textarea
              id="cfp-body"
              className="textarea"
              rows={14}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Paste or write your abstract here…"
            />
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setTitle('Writing the README you wish you had written')
              setBody(SAMPLE)
              setLimit(250)
              setIncludeTitle(true)
            }}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox
              label="Words"
              value={`${analysis.words} / ${analysis.limit}`}
              tone={analysis.overBy > 0 ? 'coral' : 'mint'}
              hint={analysis.overBy > 0 ? `${analysis.overBy} over` : 'inside the limit'}
            />
            <StatBox label="Sentences" value={analysis.sentences} tone="blue" />
            <StatBox label="Longest sentence" value={`${analysis.longestSentence} words`} tone="yellow" />
            <StatBox
              label="Reading ease"
              value={readability.fleschReadingEase}
              hint={readability.interpretation}
            />
          </StatRow>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Reviewer checklist
              </h3>
              <CopyButton value={output} label="Copy abstract" size="sm" />
              <DownloadButton
                value={output}
                filename="abstract.txt"
                mime="text/plain;charset=utf-8"
                label="Download"
                size="sm"
              />
            </div>
            <ul className="mt-2 flex flex-col gap-2">
              {ABSTRACT_ELEMENTS.map((element) => {
                const found = analysis.present.includes(element.id)
                return (
                  <li
                    key={element.id}
                    className={`flex items-start gap-2 border-2 border-ink px-3 py-2 ${
                      found ? 'bg-accent-mint/40' : 'bg-accent-yellow/40'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 border-ink font-display text-[11px] font-bold ${
                        found ? 'bg-accent-mint' : 'bg-accent-yellow'
                      }`}
                      aria-hidden
                    >
                      {found ? '✓' : '!'}
                    </span>
                    <span className="min-w-0">
                      <span className="font-display text-xs font-bold">
                        {element.label}
                        <span className="ml-2 font-mono text-[10px] uppercase text-ink-600">
                          {found ? 'covered' : 'not found'}
                        </span>
                      </span>
                      <span className="block text-xs text-ink-600">{element.hint}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>

          {analysis.notes.length > 0 && (
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Notes
              </h3>
              <ul className="mt-2 flex flex-col gap-2">
                {analysis.notes.map((note) => (
                  <li
                    key={note.id}
                    className={`border-2 border-ink px-3 py-2 text-xs ${
                      note.tone === 'good'
                        ? 'bg-accent-mint/30'
                        : note.tone === 'warn'
                          ? 'bg-accent-yellow/30'
                          : 'bg-accent-coral/30'
                    }`}
                  >
                    {note.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {body.trim() === '' ? (
            <ErrorState
              title="Nothing to review"
              message="Write or paste your abstract and the checks run here."
            />
          ) : (
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                What you will submit
              </h3>
              <pre className="output-area mt-2 whitespace-pre-wrap text-[13px]">{output}</pre>
            </div>
          )}

          <p className="hint">
            The checks are plain heuristics written for this tool — they look for the wording a
            reviewer scans for, not for the quality of the work. Read the output and decide for
            yourself.
          </p>
        </>
      }
    />
  )
}
