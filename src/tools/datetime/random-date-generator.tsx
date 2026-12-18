import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import {
  addDaysTo,
  daysBetween,
  formatDate,
  parseDateInput,
  toDateInputValue,
  weekdayName,
} from './date-utils'
import type { ToolComponentProps } from '@/types/tool'

/** A cryptographically strong integer in `[0, max)` using rejection sampling. */
function secureIndex(max: number): number {
  if (max <= 0) return 0
  const limit = Math.floor(0xffffffff / max) * max
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % max
}

/** One picked date: the formatted day and its weekday name. */
interface PickedDate {
  date: string
  weekday: string
}

/**
 * Random Date Generator — picks random calendar dates inside a range.
 */
export default function RandomDateGeneratorTool(_props: ToolComponentProps) {
  const today = new Date()
  const [start, setStart] = useState<string>(toDateInputValue(today))
  const [end, setEnd] = useState<string>(
    toDateInputValue(new Date(today.getTime() + 365 * 86_400_000)),
  )
  const [count, setCount] = useState<string>('5')
  const [unique, setUnique] = useState(true)
  const [results, setResults] = useState<PickedDate[] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const range = useMemo(() => {
    const from = parseDateInput(start)
    const to = parseDateInput(end)
    if (!from) return { error: 'Enter a valid start date.', data: null }
    if (!to) return { error: 'Enter a valid end date.', data: null }
    const span = daysBetween(from, to)
    if (span < 0) {
      return { error: 'The end date must not be before the start date.', data: null }
    }
    return {
      error: null,
      data: { from, to, span, total: span + 1 },
    }
  }, [end, start])

  const generate = () => {
    if (!range.data) return
    const from = range.data.from
    const total = range.data.total
    const wanted = Math.min(500, Math.max(1, Number(count) || 1))
    const picked: number[] = []
    const seen = new Set<number>()

    if (unique && wanted <= total) {
      // Take a random subset of the offsets, then shuffle it.
      const pool = Array.from({ length: total }, (_, index) => index)
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = secureIndex(i + 1)
        const swap = pool[i]
        pool[i] = pool[j]
        pool[j] = swap
      }
      for (const offset of pool.slice(0, wanted)) {
        picked.push(offset)
        seen.add(offset)
      }
      setNotice(null)
    } else {
      for (let i = 0; i < wanted; i += 1) {
        const offset = secureIndex(total)
        if (unique && seen.has(offset)) continue
        seen.add(offset)
        picked.push(offset)
      }
      setNotice(
        unique
          ? `That range holds only ${total} different ${
              total === 1 ? 'date' : 'dates'
            }, so ${seen.size} ${seen.size === 1 ? 'was' : 'were'} picked.`
          : null,
      )
    }

    const dates = picked.map((offset) => {
      const date = addDaysTo(from, offset)
      return {
        date: formatDate(date),
        weekday: weekdayName(date),
      }
    })

    setResults(dates)
  }

  const listText = results
    ? results.map((entry) => `${entry.date} — ${entry.weekday}`).join('\n')
    : ''

  return (
    <ToolShell
      inputTitle="Range"
      outputTitle="Random dates"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="rd-start">
              Earliest date
            </label>
            <input
              id="rd-start"
              type="date"
              className="input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="rd-end">
              Latest date
            </label>
            <input
              id="rd-end"
              type="date"
              className="input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="rd-count">
              How many dates
            </label>
            <input
              id="rd-count"
              className="input font-mono"
              inputMode="numeric"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm" htmlFor="rd-unique">
            <input
              id="rd-unique"
              type="checkbox"
              className="h-4 w-4 accent-[rgb(var(--c-ink))]"
              checked={unique}
              onChange={(e) => setUnique(e.target.checked)}
            />
            Never repeat a date
          </label>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate dates
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setStart(toDateInputValue(today))
                setEnd(
                  toDateInputValue(new Date(today.getTime() + 365 * 86_400_000)),
                )
                setCount('5')
                setUnique(true)
                setResults(null)
                setNotice(null)
              }}
            >
              Reset
            </Button>
          </div>

          {range.error && <p className="hint">{range.error}</p>}
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {range.error || !range.data ? (
            <ErrorState
              title="Check the range"
              message={range.error ?? 'Something went wrong.'}
              onRetry={() => setStart(toDateInputValue(today))}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Dates in range"
                  tone="yellow"
                  value={range.data.total.toLocaleString('en-US')}
                  hint="Inclusive of both ends"
                />
                <StatBox
                  label="Generated"
                  tone="mint"
                  value={results ? results.length : 0}
                  hint={unique ? 'All different' : 'Repeats allowed'}
                />
                <StatBox
                  label="Range"
                  tone="coral"
                  value={`${range.data.span + 1} days`}
                  hint={`${start} → ${end}`}
                />
              </StatRow>

              {results === null ? (
                <p className="hint">
                  Choose a range and press Generate dates to pick random dates
                  inside it.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton value={listText} label="Copy dates" size="sm" />
                    <DownloadButton
                      value={listText}
                      filename="random-dates.txt"
                      label="Download dates"
                      size="sm"
                    />
                  </div>

                  <ul className="flex flex-col gap-1">
                    {results.map((row, index) => (
                      <li
                        key={`${row.date}-${index}`}
                        className="flex items-center justify-between gap-3 border-2 border-ink-200 px-2 py-1 text-sm"
                      >
                        <span className="font-mono text-xs">{row.date}</span>
                        <span>{row.weekday}</span>
                      </li>
                    ))}
                  </ul>
                  {notice && <p className="hint mt-1">{notice}</p>}
                </>
              )}
            </>
          )}
        </div>
      }
    />
  )
}
