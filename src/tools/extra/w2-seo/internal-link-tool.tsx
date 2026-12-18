import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildLinkPlan, parsePages, parseSections, planToMarkdown } from './lib/internal-links'
import { CodeBlock, EstimateNote, Field, FindingRow, ScrollTable, SubHead } from './ui'

/**
 * Internal linking plan builder.
 *
 * Compares the page titles with a TF-IDF cosine similarity, proposes the most
 * similar pages as link targets, writes anchor text for each link and points
 * out pages that nothing links to.
 */

const SAMPLE_PAGES = [
  '/blog/marathon-training-plan | How to Train for a Marathon: A 16-Week Plan',
  '/blog/half-marathon-training | How to Train for a Half Marathon in 12 Weeks',
  '/blog/marathon-nutrition | What to Eat Before and During a Marathon',
  '/blog/running-shoes | The Best Running Shoes for Long Distance',
  '/blog/injury-prevention | How to Avoid Injuries While Running More',
  '/shop/marathon-plan | The 16-Week Marathon Training Plan',
].join('\n')

const SAMPLE_SECTIONS = ['blog', 'shop | *'].join('\n')

export default function InternalLinkBuilderTool(_props: ToolComponentProps) {
  const id = useId()
  const [pagesText, setPagesText] = useState(SAMPLE_PAGES)
  const [sectionsText, setSectionsText] = useState(SAMPLE_SECTIONS)
  const [linksPerPage, setLinksPerPage] = useState('3')

  const pages = useMemo(() => parsePages(pagesText), [pagesText])
  const sections = useMemo(() => parseSections(sectionsText), [sectionsText])

  const plan = useMemo(
    () =>
      buildLinkPlan(pages, sections, {
        linksPerPage: Math.max(1, Math.min(10, Number.parseInt(linksPerPage, 10) || 3)),
      }),
    [pages, sections, linksPerPage],
  )

  const reset = () => {
    setPagesText(SAMPLE_PAGES)
    setSectionsText(SAMPLE_SECTIONS)
    setLinksPerPage('3')
  }

  const markdown = useMemo(() => planToMarkdown(plan), [plan])

  const csv = useMemo(() => {
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
    const lines = [['from', 'to', 'anchor_text', 'anchor_style', 'similarity', 'shared_terms'].map(escape).join(',')]
    for (const row of plan.rows) {
      lines.push(
        [
          row.fromPath || row.fromTitle,
          row.toPath || row.toTitle,
          row.anchor,
          row.anchorStyle,
          String(row.similarity),
          row.sharedTerms.join(' '),
        ]
          .map(escape)
          .join(','),
      )
    }
    return lines.join('\n')
  }, [plan])

  return (
    <ToolShell
      inputTitle="Site pages"
      outputTitle="Linking plan"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Pages"
            htmlFor={`${id}-pages`}
            hint="One per line, as path | title. The title is what the plan reads."
          >
            <ToolTextArea
              id={`${id}-pages`}
              value={pagesText}
              onChange={setPagesText}
              rows={9}
              placeholder="/blog/my-page | How to Do The Thing"
            />
          </Field>

          <Field
            label="Site sections"
            htmlFor={`${id}-sections`}
            hint="One per line. Add * after a name to make it a hub section."
          >
            <ToolTextArea
              id={`${id}-sections`}
              value={sectionsText}
              onChange={setSectionsText}
              rows={4}
              placeholder={'blog\nshop | *'}
            />
          </Field>

          <Field
            label="Links per page"
            htmlFor={`${id}-count`}
            hint="How many suggestions each page should send."
          >
            <ToolInput
              id={`${id}-count`}
              type="number"
              value={linksPerPage}
              onChange={setLinksPerPage}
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
            <StatBox label="Pages" value={plan.pages.length} tone="yellow" />
            <StatBox label="Links planned" value={plan.rows.length} tone="blue" />
            <StatBox
              label="Orphan pages"
              value={plan.orphans.length}
              tone={plan.orphans.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox
              label="Hub page"
              value={plan.hub ? plan.hub.title.slice(0, 28) : 'None'}
              tone="mint"
              hint={plan.hub ? 'Most linked-to page' : undefined}
            />
          </StatRow>

          {plan.rows.length > 0 && (
            <div>
              <SubHead>Suggested links</SubHead>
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
                        Anchor
                      </th>
                      <th className="px-2 py-1 font-display text-[11px] uppercase tracking-wide">
                        Score
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.rows.map((row, index) => (
                      <tr key={`${row.fromPath}-${row.toPath}-${index}`} className="border-b border-ink-100">
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {row.fromPath || row.fromTitle}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {row.toPath || row.toTitle}
                        </td>
                        <td className="px-2 py-1 align-top">
                          {row.anchor}
                          {row.sharedTerms.length > 0 && (
                            <span className="block text-[11px] text-ink-400">
                              shares {row.sharedTerms.join(', ')}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-1 align-top font-mono text-[11px]">
                          {row.similarity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </ScrollTable>
              </div>
            </div>
          )}

          {plan.orphans.length > 0 && (
            <div>
              <SubHead>Orphan pages</SubHead>
              <ul className="mt-1">
                {plan.orphans.map((orphan) => (
                  <FindingRow key={orphan.path || orphan.title} tone="warn" title="No inbound links">
                    <span className="font-mono text-[12px]">{orphan.path || orphan.title}</span> —{' '}
                    {orphan.reason}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          {plan.unmatched.length > 0 && (
            <div>
              <SubHead>Pages with no close match</SubHead>
              <p className="mt-1 text-sm text-ink-600">
                {plan.unmatched.map((page) => page.title).join(' · ')}
              </p>
            </div>
          )}

          <div>
            <SubHead>Export</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={markdown} label="Copy the plan" size="sm" />
              <DownloadButton value={markdown} filename="internal-link-plan.md" label="Plan (Markdown)" size="sm" />
              <DownloadButton
                value={csv}
                filename="internal-link-plan.csv"
                label="Plan (CSV)"
                mime="text/csv;charset=utf-8"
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
              {plan.notes.map((note) => (
                <FindingRow key={note} tone="info" title="Note">
                  {note}
                </FindingRow>
              ))}
            </ul>
          </div>

          <EstimateNote>
            Similarity is a text statistic over the page titles — this tool never looks at your site,
            its traffic or its links. Read every suggestion before you use it: a link that makes sense
            to a keyword matcher does not always make sense to a reader.
          </EstimateNote>
        </div>
      }
    />
  )
}
