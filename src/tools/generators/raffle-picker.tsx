import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button, IconButton } from '@/components/ui/Button'
import { Notice, TextAreaField } from './ui'
import { cryptoRandom } from './random-lib'
import {
  buildEntrants,
  drawWinners,
  formatCsv,
  formatResults,
  parseEntrants,
  remainingEntrants,
  type Winner,
} from './raffle'
import type { ToolComponentProps } from '@/types/tool'

/**
 * Raffle Picker — draws winners from a list of names.
 *
 * The draw uses the browser's cryptographic random number generator, so no
 * name is ever sent anywhere. Every winner is written down with the time it
 * was drawn, and the log can be exported as text or CSV.
 */

const SAMPLE = `Ada Lovelace
Grace Hopper
Alan Turing
Katherine Johnson
Linus Torvalds
Barbara Liskov
Margaret Hamilton
Tim Berners-Lee`

export default function RafflePickerTool(_props: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [count, setCount] = useState(1)
  const [removeDrawn, setRemoveDrawn] = useState(true)
  const [winners, setWinners] = useState<Winner[]>([])
  const [title, setTitle] = useState('Raffle results')

  const entrants = useMemo(() => buildEntrants(parseEntrants(text)), [text])
  const remaining = useMemo(() => remainingEntrants(entrants, winners), [entrants, winners])

  const draw = useCallback(() => {
    if (remaining.length === 0) return
    const pool = removeDrawn ? remaining : entrants
    const result = drawWinners(pool, count, cryptoRandom(), () => new Date().toISOString())
    if (result.winners.length === 0) return
    setWinners((previous) => [...previous, ...result.winners])
  }, [count, entrants, remaining, removeDrawn])

  const clear = useCallback(() => setWinners([]), [])

  const textOutput = useMemo(() => formatResults(winners, title), [title, winners])
  const csvOutput = useMemo(() => formatCsv(winners), [winners])

  const duplicateNames = useMemo(() => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const entrant of entrants) {
      if (seen.has(entrant.name)) duplicates.add(entrant.name)
      seen.add(entrant.name)
    }
    return [...duplicates]
  }, [entrants])

  return (
    <ToolShell
      inputTitle="Entries"
      outputTitle="Winners"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="raffle-count">
                Winners per draw
              </label>
              <input
                id="raffle-count"
                type="number"
                className="input font-mono"
                min={1}
                max={100}
                value={count}
                onChange={(event) =>
                  setCount(Math.min(100, Math.max(1, Number(event.target.value) || 1)))
                }
              />
            </div>
            <div>
              <label className="label" htmlFor="raffle-title">
                Title for the export
              </label>
              <input
                id="raffle-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Raffle results"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#171717]"
              checked={removeDrawn}
              onChange={(event) => setRemoveDrawn(event.target.checked)}
            />
            Take winners out of the next draw
          </label>
        </div>
      }
      input={
        <>
          <TextAreaField
            label="Names"
            htmlFor="raffle-names"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="One name per line"
            hint="One name per line — commas work too."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={draw} disabled={remaining.length === 0}>
              Draw {count > 1 ? `${count} winners` : 'a winner'}
            </Button>
            <Button variant="secondary" onClick={clear} disabled={winners.length === 0}>
              Clear the log
            </Button>
          </div>

          {duplicateNames.length > 0 && (
            <Notice tone="yellow">
              {duplicateNames.length} name{duplicateNames.length === 1 ? ' appears' : 's appear'}{' '}
              more than once ({duplicateNames.slice(0, 4).join(', ')}
              {duplicateNames.length > 4 ? '…' : ''}). Each entry counts separately — remove the
              duplicates if that is not what you want.
            </Notice>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Entries" value={entrants.length} tone="yellow" />
            <StatBox label="In the draw" value={remaining.length} tone="blue" />
            <StatBox label="Drawn" value={winners.length} tone="mint" />
            <StatBox
              label="Chance"
              value={remaining.length > 0 ? `1 in ${remaining.length}` : '—'}
              hint={remaining.length > 0 ? 'per entry' : undefined}
            />
          </StatRow>

          {winners.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              No winners yet — press Draw.
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {winners.map((winner, index) => (
                <li
                  key={`${winner.id}-${winner.drawnAt}`}
                  className="flex items-center gap-2 border-2 border-ink bg-accent-mint/40 px-2 py-1.5"
                >
                  <span className="w-7 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-display text-sm font-bold">
                    {winner.name}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-ink-600">
                    {new Date(winner.drawnAt).toLocaleTimeString()}
                  </span>
                  <IconButton
                    label={`Remove ${winner.name}`}
                    variant="ghost"
                    onClick={() =>
                      setWinners((previous) =>
                        previous.filter((entry) => entry.drawnAt !== winner.drawnAt),
                      )
                    }
                  >
                    ✕
                  </IconButton>
                </li>
              ))}
            </ol>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={textOutput} label="Copy results" size="sm" />
            <DownloadButton
              value={csvOutput}
              filename="raffle-results.csv"
              mime="text/csv;charset=utf-8"
              label="Download CSV"
              size="sm"
            />
          </div>

          {winners.length > 0 && (
            <pre className="output-area whitespace-pre-wrap text-[13px]">{textOutput}</pre>
          )}

          <Notice tone="blue">
            The draw uses <code>crypto.getRandomValues</code> in your browser. Nothing is uploaded,
            and the log records the time each name was drawn so the result can be checked later.
          </Notice>
        </>
      }
    />
  )
}
