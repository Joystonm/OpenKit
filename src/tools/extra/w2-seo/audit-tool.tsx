import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  PAGE_TYPES,
  buildChecklist,
  checklistToCsv,
  checklistToMarkdown,
  groupByImpact,
  quickWins,
} from './lib/audit-checklist'
import type { PageType } from './lib/audit-checklist'
import { CodeBlock, EstimateNote, Field, FindingRow, SubHead } from './ui'

/**
 * On-page audit checklist generator.
 *
 * Builds a checklist for a page type, groups the checks by impact and effort,
 * and lets you tick them off and export the result.
 */

export default function AuditChecklistGeneratorTool(_props: ToolComponentProps) {
  const id = useId()
  const [pageType, setPageType] = useState<PageType>('blog')
  const [done, setDone] = useState<string[]>([])

  const items = useMemo(() => buildChecklist(pageType), [pageType])
  const groups = useMemo(() => groupByImpact(items), [items])
  const wins = useMemo(() => quickWins(items), [items])
  const markdown = useMemo(() => checklistToMarkdown(pageType, items, done), [pageType, items, done])
  const csv = useMemo(() => checklistToCsv(items), [items])

  const toggle = (itemId: string) =>
    setDone((previous) =>
      previous.includes(itemId)
        ? previous.filter((entry) => entry !== itemId)
        : [...previous, itemId],
    )

  const reset = () => {
    setPageType('blog')
    setDone([])
  }

  const completed = items.filter((item) => done.includes(item.id)).length
  const percent = items.length === 0 ? 0 : Math.round((completed / items.length) * 100)

  return (
    <ToolShell
      inputTitle="Page type"
      outputTitle="Checklist"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Page type"
            htmlFor={`${id}-type`}
            hint="The checklist is built from the checks that apply to this kind of page."
          >
            <select
              id={`${id}-type`}
              className="select"
              value={pageType}
              onChange={(event) => setPageType(event.target.value as PageType)}
            >
              {PAGE_TYPES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="border-2 border-ink bg-card px-3 py-2">
            <p className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
              About this page type
            </p>
            <p className="mt-1 text-sm">
              {PAGE_TYPES.find((entry) => entry.id === pageType)?.description}
            </p>
          </div>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset the checklist
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Checks" value={items.length} tone="yellow" />
            <StatBox label="High impact" value={groups[0]?.items.length ?? 0} tone="coral" />
            <StatBox label="Quick wins" value={wins.length} tone="mint" />
            <StatBox
              label="Done"
              value={`${completed}/${items.length}`}
              tone="blue"
              hint={`${percent}% complete`}
            />
          </StatRow>

          {wins.length > 0 && (
            <div>
              <SubHead>Start here — high impact, low effort</SubHead>
              <ul className="mt-1">
                {wins.map((item) => (
                  <FindingRow key={item.id} tone="ok" title={item.impact}>
                    {item.title}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          {groups.map((group) => (
            <div key={group.impact}>
              <SubHead>
                {group.impact} impact ({group.items.length})
              </SubHead>
              <ul className="mt-1">
                {group.items.map((item) => {
                  const isDone = done.includes(item.id)
                  return (
                    <li key={item.id} className="border-b border-ink-100 py-2 last:border-b-0">
                      <div className="flex items-start gap-2">
                        <input
                          id={`${id}-${item.id}`}
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggle(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#171717]"
                        />
                        <div className="min-w-0 flex-1">
                          <label
                            htmlFor={`${id}-${item.id}`}
                            className="cursor-pointer font-display text-sm font-bold"
                          >
                            {item.title}
                          </label>
                          <p className="mt-0.5 text-[11px] uppercase tracking-wide text-ink-400">
                            {item.area} · {item.effort} effort
                          </p>
                          <p className="mt-1 text-sm">
                            <span className="font-semibold">How: </span>
                            {item.how}
                          </p>
                          <p className="mt-0.5 text-sm text-ink-600">
                            <span className="font-semibold">Fix: </span>
                            {item.fix}
                          </p>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}

          <div>
            <SubHead>Export</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={markdown} label="Copy the checklist" size="sm" />
              <DownloadButton
                value={markdown}
                filename={`on-page-audit-${pageType}.md`}
                label="Download (Markdown)"
                size="sm"
              />
              <DownloadButton
                value={csv}
                filename={`on-page-audit-${pageType}.csv`}
                label="Download (CSV)"
                mime="text/csv;charset=utf-8"
                size="sm"
              />
            </div>
            <div className="mt-2">
              <CodeBlock>{markdown}</CodeBlock>
            </div>
          </div>

          <EstimateNote>
            The impact and effort ratings are this tool&apos;s own judgement of how strongly each
            check is connected to crawling, indexing and rendering a page. They are not a score
            produced by a search engine, and the list is not exhaustive — add the checks your own
            site needs.
          </EstimateNote>
        </div>
      }
    />
  )
}
