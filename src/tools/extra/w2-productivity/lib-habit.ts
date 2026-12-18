/**
 * Pure streak maths for the habit streak calculator.
 *
 * The tool reads a dated log — one entry per day you did the habit — and
 * works out the current streak, the longest streak, the completion rate and
 * the next milestone.
 */
import { differenceInCalendarDays, format, isValid, parse, parseISO } from 'date-fns'

/** One logged completion. */
export interface HabitEntry {
  /** The local date, midnight. */
  date: Date
}

/** The full streak report. */
export interface StreakReport {
  /** Days in a row, ending today or yesterday. */
  currentStreak: number
  /** The best run of days ever. */
  longestStreak: number
  /** The day the current streak started. */
  currentStreakStart: Date | null
  /** The day the longest streak started. */
  longestStreakStart: Date | null
  /** The day the longest streak ended. */
  longestStreakEnd: Date | null
  /** Total number of logged days. */
  totalEntries: number
  /** Days between the first and the last entry. */
  spanDays: number
  /** Percentage of days in the span that were logged. */
  completionRate: number
  /** The milestone the current streak is working towards. */
  nextMilestone: number
  /** Days still needed to reach the next milestone. */
  daysToMilestone: number
  /** The date the next milestone would land on if the streak holds. */
  projectedMilestoneDate: Date | null
  /** The dates of the entries that could not be read. */
  invalid: string[]
  /** The dates that were logged more than once. */
  duplicates: string[]
}

/** The milestone ladder used by the tool. */
export const MILESTONES = [7, 14, 21, 30, 50, 75, 100, 150, 200, 365]

/** Formats a date as `YYYY-MM-DD`. */
function key(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** Formats a date as `YYYY-MM-DD` for display and for the log itself. */
export function formatHabitDate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * Read a dated log.
 *
 * Each line holds one date. `2026-12-06`, `6 Dec 2026` and `06/12/2026` are
 * all understood; unreadable lines are reported rather than skipped silently.
 */
export function parseHabitLog(text: string): { entries: HabitEntry[]; invalid: string[] } {
  const entries: HabitEntry[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    let date: Date | null = null

    const iso = parseISO(line)
    if (isValid(iso)) {
      date = iso
    } else {
      const parsed = parse(line, 'd MMM yyyy', new Date())
      if (isValid(parsed)) {
        date = parsed
      } else {
        const slash = parse(line, 'dd/MM/yyyy', new Date())
        if (isValid(slash)) date = slash
      }
    }

    if (!date || !isValid(date)) {
      invalid.push(`"${line}" is not a date I can read.`)
      continue
    }

    entries.push({ date: new Date(date.getFullYear(), date.getMonth(), date.getDate()) })
  }

  return { entries, invalid }
}

/** The next milestone above a streak length. */
export function nextMilestoneFor(streak: number, milestones = MILESTONES): number {
  const sorted = [...milestones].sort((a, b) => a - b)
  const found = sorted.find((milestone) => milestone > streak)
  return found ?? sorted[sorted.length - 1]
}

/**
 * Work out the streaks for a log of dates.
 *
 * The current streak counts back from today; if today has no entry but
 * yesterday does, the streak is still alive — it just has not been extended
 * yet today.
 */
export function computeStreaks(entries: HabitEntry[], today: Date): StreakReport {
  const reference = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  const seen = new Set<string>()
  const duplicates: string[] = []
  for (const entry of entries) {
    const id = key(entry.date)
    if (seen.has(id)) {
      if (!duplicates.includes(id)) duplicates.push(id)
    } else {
      seen.add(id)
    }
  }

  const days = [...seen].map((id) => {
    const [year, month, day] = id.split('-').map(Number)
    return new Date(year, month - 1, day)
  })

  days.sort((a, b) => a.getTime() - b.getTime())

  // Longest streak: walk the sorted days and count runs.
  let longestStreak = 0
  let longestStreakStart: Date | null = null
  let longestStreakEnd: Date | null = null
  let run = 0
  let runStart: Date | null = null
  let previous: Date | null = null

  for (const day of days) {
    if (previous && differenceInCalendarDays(day, previous) === 1) {
      run += 1
    } else {
      run = 1
      runStart = day
    }
    previous = day

    if (run > longestStreak) {
      longestStreak = run
      longestStreakStart = runStart
      longestStreakEnd = day
    }
  }

  // Current streak: count back from today, allowing yesterday to carry it.
  let currentStreak = 0
  let currentStreakStart: Date | null = null

  const has = (date: Date) => seen.has(key(date))
  const shift = (date: Date, amount: number) => {
    const next = new Date(date)
    next.setDate(next.getDate() + amount)
    return next
  }

  let cursor = reference
  if (!has(cursor)) {
    cursor = shift(reference, -1)
  }

  while (has(cursor)) {
    currentStreak += 1
    currentStreakStart = cursor
    cursor = shift(cursor, -1)
  }

  const spanDays =
    days.length > 0 ? differenceInCalendarDays(days[days.length - 1], days[0]) + 1 : 0
  const completionRate = spanDays > 0 ? (days.length / spanDays) * 100 : 0

  const nextMilestone = nextMilestoneFor(currentStreak)
  const daysToMilestone = Math.max(0, nextMilestone - currentStreak)
  const projectedMilestoneDate =
    currentStreak > 0
      ? new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() + daysToMilestone)
      : null

  return {
    currentStreak,
    longestStreak,
    currentStreakStart,
    longestStreakStart,
    longestStreakEnd,
    totalEntries: days.length,
    spanDays,
    completionRate,
    nextMilestone,
    daysToMilestone,
    projectedMilestoneDate,
    invalid: [],
    duplicates,
  }
}
