import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  compareSpecificity,
  computeSpecificity,
  explainWinner,
  formatSpecificity,
} from './lib/css-specificity'
import type { SpecificityResult } from './lib/css-specificity'
import { ResetButton, ToolError } from './ui'

/**
 * CSS selector specificity.
 *
 * The counts follow the CSS Cascade: ids, then classes, attributes and
 * pseudo-classes, then types and pseudo-elements. `:is()`, `:not()` and
 * `:has()` take the specificity of their most specific argument, while
 * `:where()` always contributes nothing.
 */

interface SelectorRow {
  selector: string
  result: SpecificityResult
}

export default function DeveloperCssSpecificityTool({ tool }: ToolComponentProps) {
  const [selectors, setSelectors] = useState('.card:hover\n#app .card')
  const [compareWith, setCompareWith] = useState('.card:hover')

  const rows = useMemo<SelectorRow[]>(() => {
    return selectors
      .split(/\r\n|\r|\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((selector) => ({ selector, result: computeSpecificity(selector) }))
  }, [selectors])

  const comparison = useMemo(() => {
    const other = compareWith.trim()
    if (other === '') return null
    const result = computeSpecificity(other)
    return { selector: other, result }
  }, [compareWith])

  const verdict = useMemo(() => {
    const first = rows[0]
    if (!first || !comparison) return null
    if (first.result.error || comparison.result.error) return null
    return explainWinner(first.result, comparison.result)
  }, [rows, comparison])

  const summary = useMemo(() => {
    const lines: string[] = []
    for (const row of rows) {
      if (row.result.error) {
        lines.push(`${row.selector} — ${row.result.error}`)
        continue
      }
      lines.push(
        `${row.selector} — ${formatSpecificity(row.result.specificity)} (value ${row.result.value})`,
      )
      for (const contribution of row.result.contributions) {
        lines.push(`  ${contribution.text} → ${formatSpecificity(contribution.points)}`)
      }
    }
    if (verdict) {
      lines.push('')
      lines.push(verdict)
    }
    return lines.join('\n')
  }, [rows, verdict])

  switch (tool.id) {
    case 'css-specificity-calculator': {
      return (
        <ToolShell
          inputTitle="Selectors"
          outputTitle="Specificity"
          input={
            <>
              <ToolTextArea
                label="Selectors (one per line)"
                id="css-specificity-selector"
                value={selectors}
                onChange={setSelectors}
                rows={8}
                placeholder={'.card:hover\n#app .card\nmain > p::before'}
                hint="Each line is counted separately."
              />
              <ToolTextArea
                label="Compare the first selector with"
                id="css-specificity-compare"
                value={compareWith}
                onChange={setCompareWith}
                rows={3}
                placeholder=".card:hover"
                hint="The two are compared the way a browser compares them."
              />
              <ResetButton
                onClick={() => {
                  setSelectors('')
                  setCompareWith('')
                }}
              />
            </>
          }
          output={
            <>
              {rows.length === 0 && (
                <EmptyState
                  title="Nothing to count yet"
                  description="Enter one or more selectors on the left."
                />
              )}
              {rows.length > 0 && (
                <>
                  <StatRow>
                    <StatBox label="Selectors" value={rows.length} tone="yellow" />
                    <StatBox
                      label="Highest"
                      value={
                        rows.reduce<SpecificityResult | null>((best, row) => {
                          if (row.result.error) return best
                          if (!best) return row.result
                          return compareSpecificity(row.result.specificity, best.specificity) > 0
                            ? row.result
                            : best
                        }, null)?.value ?? '—'
                      }
                      tone="blue"
                    />
                    <StatBox
                      label="Ties"
                      value={
                        rows.filter(
                          (row, index) =>
                            !row.result.error &&
                            rows.some(
                              (other, otherIndex) =>
                                otherIndex !== index &&
                                !other.result.error &&
                                other.result.value === row.result.value,
                            ),
                        ).length
                      }
                      tone="coral"
                    />
                  </StatRow>

                  {rows.map((row) => (
                    <Panel key={row.selector} title={row.selector}>
                      {row.result.error ? (
                        <ToolError message={row.result.error} />
                      ) : (
                        <>
                          <p className="font-mono text-sm">
                            {formatSpecificity(row.result.specificity)}{' '}
                            <span className="text-ink-600">(value {row.result.value})</span>
                          </p>
                          <ul className="mt-3 flex flex-col gap-2">
                            {row.result.contributions.map((contribution, index) => (
                              <li key={`${contribution.text}-${index}`} className="min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[13px] break-all">
                                    {contribution.text}
                                  </span>
                                  <span className="border-2 border-ink bg-accent-blue px-2 py-0.5 text-[11px] font-bold uppercase">
                                    {contribution.kind}
                                  </span>
                                </div>
                                <p className="text-[12px] text-ink-600">
                                  {formatSpecificity(contribution.points)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </Panel>
                  ))}

                  {verdict && (
                    <Panel title="Which one wins">
                      <p className="text-sm">{verdict}</p>
                    </Panel>
                  )}

                  <ToolOutput
                    value={summary}
                    downloadName="specificity.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter a selector on the left to see its specificity."
                    actions={
                      summary !== '' ? (
                        <CopyButton value={summary} label="Copy report" size="sm" variant="ghost" />
                      ) : undefined
                    }
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}
