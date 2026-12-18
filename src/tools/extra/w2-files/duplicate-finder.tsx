import { useMemo, useState } from 'react'
import { Copy } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { findDuplicates } from './lib-duplicates'
import type { DuplicateGroup } from './lib-duplicates'
import { Mono, Pill } from './w2-files-ui'

const SAMPLE = `report.pdf
report.pdf
Report.PDF
report (1).pdf
report - final.pdf
IMG_2034.JPG
IMG_2034 (edited).JPG
notes.txt
notes copy.txt
budget.xlsx
budget.xlsx`

function GroupList({
  groups,
  tone,
  emptyText,
}: {
  groups: DuplicateGroup[]
  tone: 'coral' | 'yellow' | 'blue'
  emptyText: string
}) {
  if (groups.length === 0) {
    return (
      <div className="border-2 border-dashed border-ink-200 bg-card px-3 py-4 text-sm text-ink-400">
        {emptyText}
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {groups.map((group) => (
        <li key={group.key} className="border-2 border-ink bg-card px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={tone}>{group.count} copies</Pill>
            <Mono className="break-all font-bold">{group.key}</Mono>
          </div>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {group.names.map((name, index) => (
              <li key={`${name}-${index}`} className="flex items-baseline gap-2">
                <span className="text-[11px] text-ink-400">{index === 0 ? 'keep' : 'dupe'}</span>
                <Mono className="min-w-0 break-all">{name}</Mono>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

/**
 * Duplicate File Name Finder — finds repeated and near-duplicate names.
 *
 * Operates on a pasted list of names; no file is opened and nothing leaves
 * the browser.
 */
export default function DuplicateFinderTool({ tool }: ToolComponentProps) {
  const [names, setNames] = useState(SAMPLE)

  const report = useMemo(() => findDuplicates(names.split(/\r?\n/)), [names])

  const asText = useMemo(() => {
    const lines: string[] = []
    const section = (title: string, groups: DuplicateGroup[]): void => {
      lines.push(title)
      if (groups.length === 0) {
        lines.push('  (none)')
        return
      }
      for (const group of groups) {
        lines.push(`  ${group.key} — ${group.count} copies`)
        for (const name of group.names) lines.push(`    ${name}`)
      }
    }
    section('Exact duplicates', report.exact)
    section('Case-only differences', report.caseInsensitive)
    section('Near duplicates', report.near)
    return lines.join('\n')
  }, [report])

  return (
    <ToolShell
      inputTitle="File names"
      outputTitle="Duplicates"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id="dup-names"
            label="File names (one per line)"
            value={names}
            onChange={setNames}
            rows={14}
            placeholder="report.pdf"
            hint="Full paths are fine — only the last segment is compared."
          />

          <Button variant="ghost" size="sm" onClick={() => setNames(SAMPLE)}>
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Names" value={report.totalNames} tone="neutral" />
            <StatBox
              label="Exact"
              value={report.exact.length}
              tone="coral"
              hint={report.exact.length > 0 ? 'identical' : undefined}
            />
            <StatBox
              label="Near"
              value={report.near.length}
              tone="yellow"
              hint="differ only by noise"
            />
            <StatBox
              label="Redundant"
              value={report.redundantCopies}
              tone="blue"
              hint="copies you could drop"
            />
          </StatRow>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={asText} label="Copy report" size="sm" />
            <DownloadButton value={asText} filename="duplicate-report.txt" size="sm" />
            <Button
              variant="ghost"
              size="sm"
              icon={<Copy className="h-4 w-4" aria-hidden />}
              onClick={() => setNames('')}
              disabled={names.length === 0}
            >
              Clear list
            </Button>
          </div>

          {report.totalNames === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} compares the names you paste and groups the repeats.
            </div>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                  Exact duplicates
                </h3>
                <GroupList
                  groups={report.exact}
                  tone="coral"
                  emptyText="No two names are byte-for-byte identical."
                />
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                  Case-only differences
                </h3>
                <GroupList
                  groups={report.caseInsensitive}
                  tone="yellow"
                  emptyText="No names differ only by letter case."
                />
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-wide">
                  Near duplicates
                </h3>
                <GroupList
                  groups={report.near}
                  tone="blue"
                  emptyText="No names differ only by copy counters, noise words or separators."
                />
              </section>
            </>
          )}
        </div>
      }
    />
  )
}
