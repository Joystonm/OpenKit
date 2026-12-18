import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { analyseRedirects, redirectsToCsv } from './lib/redirects'
import { CodeBlock, EstimateNote, Field, FindingRow, ScrollTable, SubHead } from './ui'

/**
 * Redirect map builder.
 *
 * Turns a table of old and new URLs into a checked redirect map: it follows
 * every chain to its destination, spots loops and self redirects, and flags
 * temporary status codes on permanent moves. The result can be exported as a
 * CSV for the server or the CDN.
 */

const SAMPLE = [
  '/old-products | /products | 301',
  '/old-products/shoes | /products/running-shoes | 301',
  '/blog/2019/marathon-guide | /blog/marathon-training-plan | 301',
  '/download | /downloads | 302',
  '/partner/old | /partner/new | 301',
  '/partner/new | /partners | 301',
  '/news/2024 | /news | 301',
  '/promo | /promo | 301',
].join('\n')

export default function RedirectMapBuilderTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState(SAMPLE)

  const analysis = useMemo(() => analyseRedirects(text), [text])
  const csv = useMemo(() => redirectsToCsv(analysis), [analysis])

  const reset = () => setText(SAMPLE)

  const errors = analysis.issues.filter((issue) => issue.level === 'error')
  const warnings = analysis.issues.filter((issue) => issue.level === 'warn')

  const report = [
    ...analysis.summary,
    '',
    'Rules',
    ...analysis.rules.map(
      (rule) =>
        `  ${rule.oldUrl} -> ${rule.newUrl} [${rule.status}] hops=${rule.hops}${
          rule.isChain ? ' chain' : ''
        }${rule.isLoop ? ' loop' : ''}${rule.isSelf ? ' self' : ''}`,
    ),
    ...(analysis.issues.length > 0
      ? ['', 'Issues', ...analysis.issues.map((issue) => `  [${issue.level}] ${issue.message}`)]
      : []),
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Redirect table"
      outputTitle="Redirect map"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Old URL and new URL"
            htmlFor={`${id}-rows`}
            hint="One per line: old | new | status. The status is optional and defaults to 301."
          >
            <ToolTextArea
              id={`${id}-rows`}
              value={text}
              onChange={setText}
              rows={12}
              placeholder="/old-page | /new-page | 301"
            />
          </Field>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset to the example
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Rules" value={analysis.rules.length} tone="yellow" />
            <StatBox
              label="Errors"
              value={errors.length}
              tone={errors.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox
              label="Warnings"
              value={warnings.length}
              tone={warnings.length > 0 ? 'yellow' : 'mint'}
            />
            <StatBox
              label="Map status"
              value={analysis.valid ? 'Valid' : 'Broken'}
              tone={analysis.valid ? 'mint' : 'coral'}
            />
          </StatRow>

          {analysis.rules.length > 0 && (
            <div>
              <SubHead>Resolved map</SubHead>
              <div className="mt-2">
                <ScrollTable>
                  <thead>
                    <tr className="border-b-2 border-ink bg-card">
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        From
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        To
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Status
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Hops
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.rules.map((rule, index) => (
                      <tr
                        key={`${rule.oldUrl}-${index}`}
                        className="border-b border-ink-100"
                      >
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {rule.oldUrl}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {rule.newUrl}
                          {rule.isChain && (
                            <span className="block text-[11px] text-ink-600">
                              chain — ends at {rule.finalUrl}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {rule.status}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[11px]">{rule.hops}</td>
                      </tr>
                    ))}
                  </tbody>
                </ScrollTable>
              </div>
            </div>
          )}

          {analysis.issues.length > 0 && (
            <div>
              <SubHead>Problems found</SubHead>
              <ul className="mt-1">
                {analysis.issues.map((issue, index) => (
                  <FindingRow
                    key={`${issue.code}-${index}`}
                    tone={issue.level === 'error' ? 'error' : issue.level === 'warn' ? 'warn' : 'info'}
                    title={issue.code}
                  >
                    {issue.message}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          <div>
            <SubHead>Export</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={csv} label="Copy the CSV" size="sm" />
              <DownloadButton
                value={csv}
                filename="redirect-map.csv"
                label="Download the CSV"
                mime="text/csv;charset=utf-8"
                size="sm"
              />
              <CopyButton value={report} label="Copy the report" size="sm" />
            </div>
            <div className="mt-2">
              <CodeBlock>{csv}</CodeBlock>
            </div>
          </div>

          <EstimateNote>
            The analysis works entirely on the table you paste in. No URL is ever requested, so the
            tool cannot tell you whether a destination page actually exists — check that separately
            before you publish the map.
          </EstimateNote>
        </div>
      }
    />
  )
}
