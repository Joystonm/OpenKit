import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote, TextField } from './ui'
import { useStoredState } from './storage'

interface Block {
  id: string
  start: string
  minutes: number
  activity: string
  done: boolean
}

const STORAGE_KEY = 'openkit.daily-planner'

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `block-${Date.now()}-${idCounter}`
}

/** Convert "HH:MM" + minutes into a readable end time. */
function endTime(start: string, minutes: number): string {
  const match = start.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return ''
  const total = Number(match[1]) * 60 + Number(match[2]) + minutes
  const wrapped = total % (24 * 60)
  const h = Math.floor(wrapped / 60)
  const m = wrapped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Pad "9:5" to "09:05" so times sort and display consistently. */
function normaliseTime(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{1,2})$/)
  if (!match) return value.trim()
  const h = Math.min(23, Number(match[1]))
  const m = Math.min(59, Number(match[2]))
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * Plan a day in time blocks. Each block has a start time, a length and an
 * activity. The plan is saved in the browser.
 */
export default function DailyPlannerTool(_props: ToolComponentProps) {
  const [blocks, setBlocks, resetBlocks] = useStoredState<Block[]>(STORAGE_KEY, [])
  const [activity, setActivity] = useState('')
  const [start, setStart] = useState('09:00')
  const [minutes, setMinutes] = useState(60)
  const [error, setError] = useState<string | null>(null)

  const sorted = useMemo(
    () => [...blocks].sort((a, b) => a.start.localeCompare(b.start)),
    [blocks],
  )

  const addBlock = () => {
    const clean = activity.trim()
    if (!clean) {
      setError('Name the activity before adding a block.')
      return
    }
    if (!/^\d{1,2}:\d{1,2}$/.test(start.trim())) {
      setError('Enter a start time as HH:MM, for example 09:30.')
      return
    }
    if (minutes <= 0 || minutes > 24 * 60) {
      setError('Block length must be between 1 and 1440 minutes.')
      return
    }
    setError(null)
    setBlocks((prev) => [
      ...prev,
      { id: makeId(), start: normaliseTime(start), minutes, activity: clean, done: false },
    ])
    setActivity('')
  }

  const toggle = (id: string) =>
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, done: !b.done } : b)))

  const remove = (id: string) => setBlocks((prev) => prev.filter((b) => b.id !== id))

  const clearAll = () => {
    resetBlocks()
    setActivity('')
    setError(null)
  }

  const stats = useMemo(() => {
    const total = blocks.reduce((sum, b) => sum + b.minutes, 0)
    const done = blocks.filter((b) => b.done).reduce((sum, b) => sum + b.minutes, 0)
    return { total, done, remaining: total - done }
  }, [blocks])

  const exportText = sorted
    .map((b) => `${b.start}–${endTime(b.start, b.minutes)}  ${b.activity}${b.done ? '  [done]' : ''}`)
    .join('\n')

  return (
    <ToolShell
      inputTitle="New time block"
      outputTitle="Your day"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Activity"
            htmlFor="dp-activity"
            value={activity}
            onChange={setActivity}
            placeholder="Write the project proposal"
          />

          <TextField
            label="Start time"
            htmlFor="dp-start"
            value={start}
            onChange={setStart}
            placeholder="09:00"
            hint="24-hour clock, HH:MM."
          />

          <div>
            <label className="label" htmlFor="dp-minutes">
              Length (minutes)
            </label>
            <input
              id="dp-minutes"
              type="number"
              min={1}
              max={1440}
              className="input font-mono text-[13px]"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value) || 0)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addBlock}>
              Add block
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && <ErrorState title="Could not add that block" message={error} onRetry={addBlock} />}

          <LocalOnlyNote what="Your plan" />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Blocks" value={blocks.length} tone="yellow" />
            <StatBox label="Scheduled" value={`${Math.floor(stats.total / 60)}h ${stats.total % 60}m`} tone="blue" />
            <StatBox
              label="Completed"
              value={`${Math.floor(stats.done / 60)}h ${stats.done % 60}m`}
              tone="coral"
            />
            <StatBox
              label="Left"
              value={`${Math.floor(stats.remaining / 60)}h ${stats.remaining % 60}m`}
              tone="mint"
            />
          </StatRow>

          {blocks.length === 0 ? (
            <EmptyState
              title="Nothing planned yet"
              description="Add a block on the left — it will slot into a timeline below."
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {sorted.map((block) => (
                <li key={block.id} className="flex items-start gap-2 border-2 border-ink bg-card px-3 py-2">
                  <input
                    type="checkbox"
                    checked={block.done}
                    onChange={() => toggle(block.id)}
                    aria-label={`Mark "${block.activity}" as done`}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block break-words font-display text-sm font-bold ${
                        block.done ? 'text-ink-400 line-through' : ''
                      }`}
                    >
                      {block.activity}
                    </span>
                    <span className="block font-mono text-[12px] text-ink-600">
                      {block.start} – {endTime(block.start, block.minutes)} ({block.minutes} min)
                    </span>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => remove(block.id)}
                    aria-label={`Delete block "${block.activity}"`}
                  >
                    ✕
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {blocks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <CopyButton value={exportText} label="Copy schedule" size="sm" />
              <DownloadButton
                value={exportText}
                filename="daily-plan.txt"
                label="Download"
                size="sm"
              />
            </div>
          )}
        </>
      }
    />
  )
}
