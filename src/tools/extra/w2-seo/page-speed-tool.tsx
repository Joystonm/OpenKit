import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { ISSUE_TYPES, issuesToMarkdown, scoreIssues } from './lib/page-speed'
import { CodeBlock, EstimateNote, Field, FindingRow, ScrollTable, SubHead } from './ui'

/**
 * Page speed priority scorer.
 *
 * Scores each performance issue by estimated impact and effort and ranks the
 * list so the biggest win for the least work comes first.
 */

const SAMPLE = [
  'image-size | Hero and gallery images | 2400',
  'render-blocking | Stylesheets and scripts in the head | 4',
  'font | Web font files loaded | 3',
  'third-party | Analytics, chat and tag manager | 5',
  'large-js | Application bundle | 480',
  'dom-size | Elements in the DOM | 2400',
  'layout-shift | Cumulative layout shift | 0.18',
].join('\n')

export default function PageSpeedPriorityScorerTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState(SAMPLE)

  const result = useMemo(() => scoreIssues(text), [text])
  const markdown = useMemo(() => issuesToMarkdown(result), [result])

  const reset = () => setText(SAMPLE)

  return (
    <ToolShell
      inputTitle="Performance issues"
      outputTitle="Ranked actions"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Issues"
            htmlFor={`${id}-issues`}
            hint="One per line: type | label | measurement. The measurement is the number from your audit."
          >
            <ToolTextArea
              id={`${id}-issues`}
              value={text}
              onChange={setText}
              rows={10}
              placeholder="image-size | Hero image | 2400"
            />
          </Field>

          <div>
            <SubHead>Issue types</SubHead>
            <ul className="mt-1">
              {ISSUE_TYPES.map((type) => (
                <li key={type.key} className="border-b border-ink-100 py-1.5 last:border-b-0">
                  <span className="font-mono text-[12px] font-bold">{type.key}</span>
                  <span className="block text-[11px] text-ink-600">{type.metricLabel}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset to the example
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Issues scored" value={result.issues.length} tone="yellow" />
            <StatBox
              label="Total impact"
              value={result.totalImpact}
              tone="coral"
              hint="Estimated points"
            />
            <StatBox
              label="Total effort"
              value={result.totalEffort}
              tone="blue"
              hint="Estimated points"
            />
            <StatBox
              label="Top priority"
              value={result.issues[0]?.priority ?? '—'}
              tone="mint"
              hint={result.issues[0]?.label ?? 'No issues'}
            />
          </StatRow>

          {result.issues.length > 0 && (
            <div>
              <SubHead>Ranked action list</SubHead>
              <div className="mt-2">
                <ScrollTable>
                  <thead>
                    <tr className="border-b-2 border-ink bg-card">
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Priority
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Issue
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Impact
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Effort
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.issues.map((issue) => (
                      <tr key={issue.key} className="border-b border-ink-100">
                        <td className="px-2 py-1 align-top font-display font-bold">{issue.priority}</td>
                        <td className="px-2 py-1 align-top">
                          {issue.label}
                          {issue.metricText && (
                            <span className="block font-mono text-[11px] text-ink-400">
                              {issue.metricText} {issue.type.metricUnit}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[12px]">{issue.impact}</td>
                        <td className="px-2 py-1 align-top font-mono text-[12px]">{issue.effort}</td>
                      </tr>
                    ))}
                  </tbody>
                </ScrollTable>
              </div>
            </div>
          )}

          {result.issues.length > 0 && (
            <div>
              <SubHead>What to do</SubHead>
              <ul className="mt-1">
                {result.issues.map((issue) => (
                  <FindingRow
                    key={`${issue.key}-action`}
                    tone={issue.priority >= 8 ? 'ok' : 'info'}
                    title={issue.label}
                  >
                    {issue.action}
                    {issue.saving && (
                      <span className="block text-[11px] text-ink-600">{issue.saving}</span>
                    )}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          {result.unknown.length > 0 && (
            <div>
              <SubHead>Rows that were not recognised</SubHead>
              <p className="mt-1 font-mono text-[12px] break-words">{result.unknown.join(', ')}</p>
            </div>
          )}

          <div>
            <SubHead>Export</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={markdown} label="Copy the action list" size="sm" />
              <DownloadButton
                value={markdown}
                filename="page-speed-priorities.md"
                label="Download the list"
                size="sm"
              />
            </div>
            <div className="mt-2">
              <CodeBlock>{markdown}</CodeBlock>
            </div>
          </div>

          <div>
            <SubHead>Notes</SubHead>
            <ul className="mt-1">
              {result.summary.map((note) => (
                <FindingRow key={note} tone="info" title="Note">
                  {note}
                </FindingRow>
              ))}
            </ul>
          </div>

          <EstimateNote>
            The impact points, the effort points and the priority score are this tool&apos;s own
            estimates, not a ranking produced by a search engine and not a measurement from a lab
            test. Use them to order your work, then confirm the real effect with a page speed
            report on the finished page.
          </EstimateNote>
        </div>
      }
    />
  )
}
