import { useMemo, useState } from 'react'
import { Regex } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { GLOB_SYNTAX_HELP, evaluateGlob, globToRegExp } from './lib-glob'
import { DataTable, Mono, Pill } from './w2-files-ui'

const SAMPLE = `report.pdf
notes.txt
photo.jpg
photo.png
src/index.ts
src/components/Button.tsx
src/components/Card.tsx
data/2024/report.pdf
data/2025/report.pdf
archive.zip`

/**
 * File Name Glob Matcher — tests a list of names against a glob pattern.
 *
 * The matching happens locally in the tab; no name is ever sent anywhere.
 */
export default function GlobMatcherTool({ tool }: ToolComponentProps) {
  const [pattern, setPattern] = useState('*.{ts,tsx}')
  const [names, setNames] = useState(SAMPLE)
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [fullPath, setFullPath] = useState(false)

  const results = useMemo(
    () => evaluateGlob(names.split(/\r?\n/), pattern, { caseSensitive, matchFullPath: fullPath }),
    [names, pattern, caseSensitive, fullPath],
  )

  const matched = results.filter((result) => result.matched)
  const unmatched = results.filter((result) => !result.matched)

  const regex = useMemo(() => {
    try {
      return globToRegExp(pattern, { caseSensitive }).source
    } catch {
      return null
    }
  }, [pattern, caseSensitive])

  const report = useMemo(() => {
    const lines = [`Pattern: ${pattern}`, `Matched ${matched.length} of ${results.length}`, '']
    lines.push('Matched:')
    for (const result of matched) lines.push(`  ${result.name}`)
    lines.push('')
    lines.push('Not matched:')
    for (const result of unmatched) lines.push(`  ${result.name}`)
    return lines.join('\n')
  }, [pattern, matched, unmatched, results.length])

  return (
    <ToolShell
      inputTitle="Pattern and names"
      outputTitle="Match results"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="glob-pattern">
              Glob pattern
            </label>
            <input
              id="glob-pattern"
              className="input font-mono text-[13px]"
              value={pattern}
              onChange={(event) => setPattern(event.target.value)}
              placeholder="**/*.ts"
            />
          </div>

          <ToolTextArea
            id="glob-names"
            label="File names (one per line)"
            value={names}
            onChange={setNames}
            rows={12}
            placeholder="src/index.ts"
          />

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={caseSensitive}
                onChange={(event) => setCaseSensitive(event.target.checked)}
              />
              Case sensitive
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fullPath}
                onChange={(event) => setFullPath(event.target.checked)}
              />
              Match the whole path
            </label>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPattern('*.{ts,tsx}')
              setNames(SAMPLE)
              setCaseSensitive(false)
              setFullPath(false)
            }}
          >
            Reset
          </Button>

          <details className="border-2 border-ink bg-card px-3 py-2">
            <summary className="cursor-pointer font-display text-sm font-bold">
              <Regex className="mr-1 inline h-4 w-4" aria-hidden />
              Pattern syntax
            </summary>
            <dl className="mt-2 grid gap-1 text-sm">
              {GLOB_SYNTAX_HELP.map((item) => (
                <div key={item.token} className="flex flex-wrap items-baseline gap-2">
                  <dt>
                    <Mono className="font-bold">{item.token}</Mono>
                  </dt>
                  <dd className="text-ink-600">{item.meaning}</dd>
                </div>
              ))}
            </dl>
            {regex && (
              <p className="mt-2 text-xs text-ink-400">
                Compiled to <Mono>{regex}</Mono>
              </p>
            )}
          </details>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Tested" value={results.length} tone="neutral" />
            <StatBox label="Matched" value={matched.length} tone="mint" />
            <StatBox label="No match" value={unmatched.length} tone="coral" />
            <StatBox
              label="Match rate"
              value={results.length ? `${Math.round((matched.length / results.length) * 100)} %` : '—'}
              tone="yellow"
            />
          </StatRow>

          <CopyButton value={report} label="Copy match report" size="sm" />

          {results.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              {tool.name} checks each name against the pattern you write.
            </div>
          ) : (
            <DataTable head={['Name', 'Result']} label="Glob match results" className="max-h-[440px] overflow-auto">
              {results.map((result, index) => (
                <tr key={`${result.name}-${index}`} className="border-b border-ink-200">
                  <td className="px-2 py-1.5">
                    <Mono className="break-all">{result.name}</Mono>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5">
                    {result.matched ? (
                      <Pill tone="mint">Match</Pill>
                    ) : (
                      <Pill tone="coral">No match</Pill>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </div>
      }
    />
  )
}
