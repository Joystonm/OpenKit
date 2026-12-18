import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { letterFrequency } from './lib'
import { LiveRegion } from './shared'

/**
 * Counts how often each letter A–Z appears in a text.
 *
 * The bar chart is proportional: the most common letter always fills the
 * full width, so the visual ranking works even for short samples.
 */
export default function LetterFrequencyTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')

  const rows = useMemo(() => letterFrequency(text), [text])

  const total = useMemo(() => rows.reduce((sum, row) => sum + row.count, 0), [rows])
  const distinct = useMemo(() => rows.filter((row) => row.count > 0).length, [rows])
  const top = rows[0]

  const maxCount = top && top.count > 0 ? top.count : 1

  const plainReport = useMemo(
    () =>
      rows
        .map((row) => `${row.letter}\t${row.count}\t${row.percentage.toFixed(2)}%`)
        .join('\n'),
    [rows],
  )

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Letter frequency"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <ToolTextArea
            id="frequency-input"
            label="Text to analyse"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste an article, a poem or a pangram…"
            hint="Only the letters A–Z are counted. Case is ignored."
          />
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Letters counted" value={total} tone="yellow" />
            <StatBox label="Distinct letters" value={distinct} tone="mint" />
            <StatBox
              label="Most common"
              value={top && top.count > 0 ? top.letter : '—'}
              tone="blue"
              hint={
                top && top.count > 0
                  ? `${top.count}× · ${top.percentage.toFixed(1)}% of all letters`
                  : undefined
              }
            />
          </StatRow>

          {total > 0 ? (
            <ul className="min-w-0 border-2 border-ink bg-card">
              <li className="flex items-center justify-between gap-3 border-b-2 border-ink bg-accent-blue/30 px-3 py-2 font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                <span>{tool.name}</span>
                <span className="font-mono normal-case tracking-normal">count · share</span>
              </li>
              {rows.map((row) => (
                <li
                  key={row.letter}
                  className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-3 border-b-2 border-ink-200 px-3 py-1.5"
                >
                  <span className="font-display text-sm font-bold">{row.letter}</span>
                  <span className="h-3 min-w-0 border-2 border-ink bg-card">
                    <span
                      className="block h-full bg-accent-blue"
                      style={{ width: `${(row.count / maxCount) * 100}%` }}
                    />
                  </span>
                  <span className="font-mono text-xs tabular-nums text-ink-700">
                    {row.count} · {row.percentage.toFixed(2)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              The letter breakdown appears here.
            </div>
          )}

          <ToolOutput
            value={plainReport}
            downloadName="letter-frequency.txt"
            emptyMessage="A plain-text table of counts appears here."
          />
        </LiveRegion>
      }
    />
  )
}
