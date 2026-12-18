import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  LEITNER_BOX_COUNT,
  LEITNER_INTERVALS,
  addDays,
  formatDate,
  isoKey,
  leitnerInterval,
  leitnerLadder,
  leitnerNextReviewDate,
  leitnerSchedule,
  parseIsoDate,
} from './lib'
import type { LeitnerCard } from './lib'
import { DataTable, Note, Tag, TextAreaField } from './ui'

const SAMPLE = `Photosynthesis | 3
Krebs cycle | 1
Mitosis | 4
Osmosis | 2
Enzymes | 5`

const BOX_COLOURS = ['bg-accent-coral', 'bg-accent-yellow', 'bg-accent-mint', 'bg-accent-blue', 'bg-accent-yellow']

interface ParsedCard {
  term: string
  box: number
  error?: string
}

/** Split `term | box` lines into cards, flagging anything unreadable. */
function parseCards(text: string): { cards: ParsedCard[]; errors: string[] } {
  const cards: ParsedCard[] = []
  const errors: string[] = []

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line.length === 0) continue

    const parts = line.split(/\s*[|;]\s*/)
    const term = parts[0].trim()
    if (term.length === 0) {
      errors.push(`"${line}" has no card name.`)
      continue
    }
    if (parts.length === 1) {
      cards.push({ term, box: 1 })
      continue
    }
    const box = Number(parts[1])
    if (!Number.isInteger(box) || box < 1 || box > LEITNER_BOX_COUNT) {
      errors.push(`"${line}" needs a box number between 1 and ${LEITNER_BOX_COUNT}.`)
      continue
    }
    cards.push({ term, box })
  }

  return { cards, errors }
}

/**
 * Leitner box planner.
 *
 * Cards sit in boxes 1–5 and are reviewed every 1, 2, 4, 8 and 16 days.
 * The planner works out when each card is next due and lays out a review
 * calendar over the coming weeks.
 */
export default function LeitnerBoxPlanner({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [startDate, setStartDate] = useState('')
  const [horizon, setHorizon] = useState('28')

  const result = useMemo(() => {
    const parsed = parseCards(text)
    const start = startDate ? parseIsoDate(startDate) : new Date()
    if (!start) {
      return { ok: false as const, error: 'The start date is not a valid date.' }
    }
    const days = Number(horizon)
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      return { ok: false as const, error: 'The calendar window must be between 1 and 365 days.' }
    }
    if (parsed.cards.length === 0) {
      return { ok: false as const, error: 'Add at least one card, written as "Term | box".' }
    }

    const cards: LeitnerCard[] = parsed.cards.map((card, index) => ({
      id: `card-${index}`,
      term: card.term,
      box: card.box,
    }))

    const schedule = leitnerSchedule(cards, start, days)

    const rows = cards.map((card) => {
      const ladder = leitnerLadder(card.box, start, LEITNER_BOX_COUNT + 2)
      const next = leitnerNextReviewDate(card.box, start)
      const promoted = ladder.find((step) => step.box === card.box + 1)
      return {
        card,
        interval: leitnerInterval(card.box),
        next,
        graduate: promoted?.date ?? null,
        ladder,
      }
    })

    const boxCounts = new Array(LEITNER_BOX_COUNT + 1).fill(0) as number[]
    for (const card of cards) boxCounts[card.box] += 1

    const summary = [
      `Leitner plan — ${cards.length} cards over ${days} days`,
      ...rows.map(
        (row) =>
          `Box ${row.card.box}: ${row.card.term} — every ${row.interval} day${
            row.interval === 1 ? '' : 's'
          }, next review ${formatDate(row.next)}`,
      ),
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      cards,
      rows,
      schedule,
      start,
      days,
      boxCounts,
      summary,
      errors: parsed.errors,
    }
  }, [text, startDate, horizon])

  const reset = () => {
    setText(SAMPLE)
    setStartDate('')
    setHorizon('28')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Cards"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the schedule will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const calendarText = result.schedule.days
    .map((day) => {
      const items = day.items.map((item) => `    Box ${item.box} — ${item.term}`).join('\n')
      return `${formatDate(day.date)}  (${day.items.length})\n${items}`
    })
    .join('\n\n')

  return (
    <ToolShell
      inputTitle="Cards"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Cards and their box"
            value={text}
            onChange={setText}
            rows={9}
            placeholder={'Photosynthesis | 3\nKrebs cycle | 1'}
            hint="One card per line: name | box (1–5). A card with no box starts in box 1."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="leitner-start">
                Start date
              </label>
              <input
                id="leitner-start"
                type="date"
                className="input"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
              <p className="hint mt-1">Leave empty to start today.</p>
            </div>
            <div>
              <label className="label" htmlFor="leitner-horizon">
                Calendar window (days)
              </label>
              <input
                id="leitner-horizon"
                type="number"
                min={1}
                max={365}
                className="input"
                value={horizon}
                onChange={(event) => setHorizon(event.target.value)}
              />
              <p className="hint mt-1">How far ahead to lay out reviews.</p>
            </div>
          </div>
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Cards" value={result.cards.length} tone="yellow" />
            <StatBox label="Reviews" value={result.schedule.totalReviews} tone="blue" hint={`over ${result.days} days`} />
            <StatBox
              label="Busiest day"
              value={
                result.schedule.days.length > 0
                  ? Math.max(...result.schedule.days.map((day) => day.items.length))
                  : 0
              }
              tone="coral"
              hint="cards due"
            />
            <StatBox
              label="Next review"
              value={
                result.schedule.days.length > 0 ? formatDate(result.schedule.days[0].date) : '—'
              }
              tone="mint"
            />
          </StatRow>

          {result.errors.length > 0 && (
            <Note tone="coral">
              {result.errors.length} line{result.errors.length === 1 ? '' : 's'} could not be read and{' '}
              {result.errors.length === 1 ? 'was' : 'were'} skipped: {result.errors.join(' ')}
            </Note>
          )}

          <Note tone="blue">
            Box intervals are fixed at 1, 2, 4, 8 and 16 days. The calendar assumes every card is answered
            correctly, which is the fastest route through the boxes.
          </Note>

          <div>
            <h3 className="font-display text-sm font-bold">Box spread</h3>
            <div className="mt-1 flex flex-wrap gap-2">
              {result.boxCounts.slice(1).map((count, index) => (
                <Tag key={index} tone="neutral">
                  <span className={`inline-block h-3 w-3 border border-ink ${BOX_COLOURS[index]}`} aria-hidden />{' '}
                  Box {index + 1}: {count} · every {LEITNER_INTERVALS[index]}d
                </Tag>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Next review dates</h3>
            <div className="mt-1">
              <DataTable
                head={['Card', 'Box', 'Every', 'Next review', 'Graduates to next box']}
                rows={result.rows.map((row) => [
                  row.card.term,
                  row.card.box,
                  `${row.interval}d`,
                  formatDate(row.next),
                  row.graduate ? formatDate(row.graduate) : '—',
                ])}
              />
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold">Review calendar</h3>
            {result.schedule.days.length === 0 ? (
              <p className="mt-1 text-sm text-ink-600">No reviews fall inside this window.</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-2">
                {result.schedule.days.map((day) => (
                  <li key={isoKey(day.date)} className="border-2 border-ink bg-card p-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{formatDate(day.date)}</span>
                      <Tag tone={day.items.length > 3 ? 'coral' : 'neutral'}>
                        {day.items.length} card{day.items.length === 1 ? '' : 's'}
                      </Tag>
                    </div>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {day.items.map((item, index) => (
                        <li key={index} className="font-mono text-[13px]">
                          <span className="text-ink-500">Box {item.box}</span> — {item.term}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.summary} label="Copy summary" size="sm" />
            <DownloadButton value={calendarText} filename="leitner-calendar.txt" label="Download calendar" size="sm" />
          </div>
          <p className="hint">
            The plan runs from {formatDate(result.start)} to {formatDate(addDays(result.start, result.days))}.
          </p>
        </div>
      }
    />
  )
}
