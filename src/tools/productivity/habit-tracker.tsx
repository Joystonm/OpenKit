import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { LocalOnlyNote, TextField } from './ui'
import { useStoredState } from './storage'

interface Habit {
  id: string
  name: string
  /** ISO date (yyyy-mm-dd) keys that were completed. */
  done: string[]
}

const STORAGE_KEY = 'openkit.habits'

/** How many days of history the grid shows. */
const HISTORY_DAYS = 14

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `habit-${Date.now()}-${idCounter}`
}

function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The last `count` days, oldest first, ending today. */
function recentDays(count: number): { key: string; weekday: string; day: number }[] {
  const days: { key: string; weekday: string; day: number }[] = []
  const today = new Date()
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    days.push({
      key: isoDate(d),
      weekday: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      day: d.getDate(),
    })
  }
  return days
}

/** Count consecutive days ending today (or yesterday) that are completed. */
function currentStreak(done: string[]): number {
  const set = new Set(done)
  const cursor = new Date()
  let streak = 0
  // Allow today to be missed without breaking the streak yet.
  if (!set.has(isoDate(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (set.has(isoDate(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/**
 * Track daily habits with a two-week grid, streaks and completion rates.
 * The data is stored in the browser.
 */
export default function HabitTrackerTool(_props: ToolComponentProps) {
  const [habits, setHabits, resetHabits] = useStoredState<Habit[]>(STORAGE_KEY, [])
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const days = useMemo(() => recentDays(HISTORY_DAYS), [])

  const addHabit = () => {
    const clean = name.trim()
    if (!clean) {
      setError('Give the habit a name first.')
      return
    }
    setError(null)
    setHabits((prev) => [{ id: makeId(), name: clean, done: [] }, ...prev])
    setName('')
  }

  const toggle = (habitId: string, dateKey: string) => {
    setHabits((prev) =>
      prev.map((habit) => {
        if (habit.id !== habitId) return habit
        const has = habit.done.includes(dateKey)
        return {
          ...habit,
          done: has ? habit.done.filter((d) => d !== dateKey) : [...habit.done, dateKey],
        }
      }),
    )
  }

  const removeHabit = (habitId: string) =>
    setHabits((prev) => prev.filter((h) => h.id !== habitId))

  const clearAll = () => {
    resetHabits()
    setName('')
    setError(null)
  }

  const todayKey = isoDate(new Date())

  const stats = useMemo(() => {
    const streaks = habits.map((h) => currentStreak(h.done))
    const best = streaks.length ? Math.max(...streaks) : 0
    const doneToday = habits.filter((h) => h.done.includes(todayKey)).length
    // Only count the days that are actually on screen, so the rate can never
    // drift above 100% once old history is kept.
    const window = new Set(days.map((d) => d.key))
    const totalSlots = habits.length * HISTORY_DAYS
    const filledSlots = habits.reduce(
      (sum, h) => sum + h.done.filter((d) => window.has(d)).length,
      0,
    )
    return {
      best,
      doneToday,
      rate: totalSlots ? Math.round((filledSlots / totalSlots) * 100) : 0,
      streaks,
    }
  }, [habits, todayKey, days])

  const exportText = habits
    .map((habit) => {
      const marks = days
        .map((d) => (habit.done.includes(d.key) ? '█' : '·'))
        .join('')
      return `${habit.name.padEnd(20, ' ')} ${marks}  streak: ${currentStreak(habit.done)}`
    })
    .join('\n')

  return (
    <ToolShell
      inputTitle="Habits"
      outputTitle="Tracker"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="New habit"
            htmlFor="ht-name"
            value={name}
            onChange={setName}
            placeholder="Drink a glass of water"
            hint="Habits are tracked daily, today plus the previous 13 days."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={addHabit}>
              Add habit
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Clear all
            </Button>
          </div>

          {error && <ErrorState title="Could not add that habit" message={error} onRetry={addHabit} />}

          <LocalOnlyNote what="Your habit history" />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Habits" value={habits.length} tone="yellow" />
            <StatBox label="Done today" value={`${stats.doneToday}/${habits.length}`} tone="blue" />
            <StatBox label="Best streak" value={`${stats.best} d`} tone="coral" />
            <StatBox label="14-day rate" value={`${stats.rate}%`} tone="mint" />
          </StatRow>

          {habits.length === 0 ? (
            <EmptyState
              title="No habits yet"
              description="Add a habit on the left, then tick off the days you complete it."
            />
          ) : (
            <div className="max-h-[420px] overflow-auto border-2 border-ink">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink bg-accent-yellow">
                    <th className="sticky left-0 bg-accent-yellow px-2 py-1.5 text-left font-display text-[10px] uppercase tracking-wide">
                      Habit
                    </th>
                    {days.map((d) => (
                      <th
                        key={d.key}
                        className="px-0.5 py-1 text-center font-display text-[10px] font-bold"
                      >
                        <span className="block">{d.weekday}</span>
                        <span className="block font-mono text-[9px]">{d.day}</span>
                      </th>
                    ))}
                    <th className="px-2 py-1.5 text-center font-display text-[10px] uppercase tracking-wide">
                      Streak
                    </th>
                    <th className="px-2 py-1.5" />
                  </tr>
                </thead>
                <tbody>
                  {habits.map((habit, index) => (
                    <tr key={habit.id} className="border-b border-ink-200 last:border-b-0">
                      <td className="sticky left-0 max-w-[140px] truncate bg-card px-2 py-1 font-display text-xs font-bold">
                        {habit.name}
                      </td>
                      {days.map((d) => {
                        const done = habit.done.includes(d.key)
                        const isToday = d.key === todayKey
                        return (
                          <td key={d.key} className="px-0.5 py-1 text-center">
                            <button
                              type="button"
                              onClick={() => toggle(habit.id, d.key)}
                              aria-label={`${done ? 'Untick' : 'Tick'} ${habit.name} on ${d.key}`}
                              aria-pressed={done}
                              className={`h-5 w-5 border-2 border-ink text-[9px] font-bold leading-none ${
                                done ? 'bg-accent-mint' : isToday ? 'bg-accent-yellow' : 'bg-card'
                              }`}
                            >
                              {done ? '✓' : ''}
                            </button>
                          </td>
                        )
                      })}
                      <td className="px-2 py-1 text-center font-mono text-xs font-bold">
                        {stats.streaks[index]}d
                      </td>
                      <td className="px-2 py-1 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => removeHabit(habit.id)}
                          aria-label={`Delete habit "${habit.name}"`}
                        >
                          ✕
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {habits.length > 0 && <CopyButton value={exportText} label="Copy tracker" size="sm" />}
        </>
      }
    />
  )
}
