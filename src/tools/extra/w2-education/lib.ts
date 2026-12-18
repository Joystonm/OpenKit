/**
 * Pure helpers for the wave-two education tools.
 *
 * Everything in this file is deterministic, framework-free and side-effect
 * free so it can be unit-tested directly and reused by the tool components.
 * No network access, no DOM — just numbers, strings and dates.
 */

/* ------------------------------------------------------------------ dates */

export const MS_PER_DAY = 86_400_000

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Parse a `YYYY-MM-DD` string into a local date at midday (DST-safe). */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day, 12, 0, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

/** Midnight of the given date, in local time. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
}

/** Add whole days to a date, keeping the time of day. */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0)
  next.setDate(next.getDate() + Math.round(days))
  return next
}

/** Whole days between two dates (ignoring the time of day). */
export function daysBetween(from: Date, to: Date): number {
  const a = startOfDay(from).getTime()
  const b = startOfDay(to).getTime()
  return Math.round((b - a) / MS_PER_DAY)
}

/** `Mon 5 Jan 2026` */
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** `5 Jan` */
export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** `09:30` for 570 minutes past midnight. */
export function formatClock(minutes: number): string {
  const normalised = ((Math.round(minutes) % 1440) + 1440) % 1440
  const hours = Math.floor(normalised / 60)
  const mins = normalised % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

/** Parse `9:30` / `09:30` into minutes past midnight. Returns null if invalid. */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const mins = Number(match[2])
  if (hours > 23 || mins > 59) return null
  return hours * 60 + mins
}

/** `Monday` for a `Date#getDay()` value. */
export function weekdayName(day: number): string {
  return WEEKDAY_NAMES[((day % 7) + 7) % 7]
}

/* ---------------------------------------------------------------- leitner */

/**
 * The classic Leitner intervals, in days, for boxes 1–5.
 * Box 1 is reviewed every day, box 5 every 16 days.
 */
export const LEITNER_INTERVALS: readonly number[] = [1, 2, 4, 8, 16]

/** The number of boxes in the system. */
export const LEITNER_BOX_COUNT = LEITNER_INTERVALS.length

/** Clamp any number into a valid box (1–5). */
export function clampBox(box: number): number {
  if (!Number.isFinite(box)) return 1
  return Math.min(LEITNER_BOX_COUNT, Math.max(1, Math.round(box)))
}

/** The review interval, in days, for a box. */
export function leitnerInterval(box: number): number {
  return LEITNER_INTERVALS[clampBox(box) - 1]
}

/** The box a card moves to after a review. Correct promotes, wrong demotes. */
export function nextLeitnerBox(box: number, correct: boolean): number {
  const current = clampBox(box)
  if (correct) return Math.min(LEITNER_BOX_COUNT, current + 1)
  return Math.max(1, current - 1)
}

/** The date a card in `box` comes back for review, counting from `from`. */
export function leitnerNextReviewDate(box: number, from: Date): Date {
  return addDays(from, leitnerInterval(box))
}

export interface LeitnerCard {
  id: string
  term: string
  box: number
}

export interface LeitnerStep {
  /** The box the card sits in for this review. */
  box: number
  /** The day of this review. */
  date: Date
  /** The gap, in days, between this review and the previous one. */
  interval: number
}

/**
 * The review ladder for one card, assuming it is answered correctly each
 * time. The first review happens on `startDate` in `startBox`; each correct
 * answer promotes the card one box and schedules the next review using the
 * new box's interval.
 */
export function leitnerLadder(startBox: number, startDate: Date, steps: number): LeitnerStep[] {
  const ladder: LeitnerStep[] = []
  let box = clampBox(startBox)
  let date = new Date(startDate.getTime())
  for (let index = 0; index < Math.max(0, Math.floor(steps)); index += 1) {
    const interval = index === 0 ? 0 : leitnerInterval(box)
    ladder.push({ box, date: new Date(date.getTime()), interval })
    const promoted = Math.min(LEITNER_BOX_COUNT, box + 1)
    date = addDays(date, leitnerInterval(promoted))
    box = promoted
  }
  return ladder
}

export interface LeitnerDueItem {
  term: string
  cardId: string
  box: number
}

export interface LeitnerDay {
  date: Date
  items: LeitnerDueItem[]
}

export interface LeitnerSchedule {
  days: LeitnerDay[]
  totalReviews: number
  /** How many reviews fall on each day of the window, keyed by `YYYY-MM-DD`. */
  byDate: Record<string, number>
}

/**
 * Build the review calendar for a set of cards over `horizonDays`, starting
 * from `startDate`. Every card is assumed to be answered correctly, so the
 * calendar shows the fastest possible route through the boxes.
 */
export function leitnerSchedule(
  cards: LeitnerCard[],
  startDate: Date,
  horizonDays: number,
): LeitnerSchedule {
  const horizon = Math.max(1, Math.floor(horizonDays))
  const end = addDays(startDate, horizon)
  const byDate: Record<string, number> = {}
  const days: LeitnerDay[] = []

  for (const card of cards) {
    const ladder = leitnerLadder(card.box, startDate, LEITNER_BOX_COUNT + 2)
    for (const step of ladder) {
      if (step.date.getTime() < startDate.getTime()) continue
      if (step.date.getTime() > end.getTime()) continue
      const key = isoKey(step.date)
      byDate[key] = (byDate[key] ?? 0) + 1
      let day = days.find((entry) => isoKey(entry.date) === key)
      if (!day) {
        day = { date: step.date, items: [] }
        days.push(day)
      }
      day.items.push({ term: card.term, cardId: card.id, box: step.box })
    }
  }

  days.sort((a, b) => a.date.getTime() - b.date.getTime())
  for (const day of days) {
    day.items.sort((a, b) => a.box - b.box || a.term.localeCompare(b.term))
  }

  const totalReviews = days.reduce((sum, day) => sum + day.items.length, 0)
  return { days, totalReviews, byDate }
}

/** `YYYY-MM-DD` for a date. */
export function isoKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/* ----------------------------------------------------------------- rubric */

export interface RubricCriterion {
  name: string
  /** Percentage of the total mark. */
  weight: number
}

export interface RubricLevel {
  label: string
  /** Points for this level, normally 1–4. */
  score: number
  descriptor: string
}

export interface GradeBand {
  min: number
  label: string
}

/** The default A–F bands, expressed as a percentage of the total. */
export const DEFAULT_BANDS: readonly GradeBand[] = [
  { min: 90, label: 'A' },
  { min: 80, label: 'B' },
  { min: 70, label: 'C' },
  { min: 60, label: 'D' },
  { min: 0, label: 'F' },
]

/**
 * Parse rubric criteria, one per line.
 *
 * `Argument and evidence | 30` — the part after the separator is the
 * weight. A line with no weight gets an equal share of whatever is left.
 */
export function parseCriteria(text: string): {
  criteria: RubricCriterion[]
  errors: string[]
} {
  const criteria: RubricCriterion[] = []
  const errors: string[] = []
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  for (const line of lines) {
    const match = /^(.*?)\s*(?:\||—|–|-|:)\s*(\d+(?:\.\d+)?)\s*%?$/.exec(line)
    if (match) {
      const name = match[1].trim()
      const weight = Number(match[2])
      if (name.length === 0) {
        errors.push(`"${line}" has no criterion name.`)
        continue
      }
      if (!Number.isFinite(weight) || weight <= 0) {
        errors.push(`"${line}" has a weight that is not a positive number.`)
        continue
      }
      criteria.push({ name, weight })
      continue
    }
    if (line.length > 0) criteria.push({ name: line, weight: 0 })
  }

  return { criteria, errors }
}

/**
 * Parse performance levels, one per line.
 *
 * `4 | Excellent | Clear, specific argument` — score, label and descriptor
 * are all optional. Missing scores are assigned from the top down.
 */
export function parseLevels(text: string): RubricLevel[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const parsed = lines.map((line) => {
    const parts = line.split(/\s*(?:\||—|–)\s*/).map((part) => part.trim())
    const first = parts[0] ?? ''
    const scoreMatch = /^(\d+(?:\.\d+)?)$/.exec(first)
    const score = scoreMatch ? Number(scoreMatch[1]) : null
    const rest = scoreMatch ? parts.slice(1) : parts
    const label = rest[0] ?? ''
    const descriptor = rest.slice(1).join(' — ')
    return { score, label, descriptor }
  })

  const withScores = parsed.filter((level) => level.score !== null)
  const fallbackTop = withScores.length > 0 ? Math.max(...withScores.map((l) => l.score as number)) : parsed.length
  const fallbackStep = Math.max(1, Math.floor(fallbackTop / Math.max(1, parsed.length)))

  return parsed.map((level, index) => {
    const score = level.score ?? Math.max(1, fallbackTop - fallbackStep * index)
    return { score, label: level.label || `Level ${index + 1}`, descriptor: level.descriptor }
  })
}

/**
 * The weighted total for a set of criterion/level selections.
 *
 * Each criterion contributes `weight × (level score ÷ top score)`, and the
 * whole thing is rescaled so it always reads as a percentage, even when the
 * weights do not add up to 100.
 */
export function rubricTotal(
  criteria: RubricCriterion[],
  levels: RubricLevel[],
  selections: Record<string, number>,
): number {
  if (criteria.length === 0 || levels.length === 0) return 0
  const topScore = Math.max(...levels.map((level) => level.score), 1)
  const totalWeight = criteria.reduce((sum, criterion) => sum + criterion.weight, 0)
  if (totalWeight <= 0) return 0

  let earned = 0
  let counted = 0
  for (const criterion of criteria) {
    const index = selections[criterion.name]
    if (index === undefined) continue
    const level = levels[index]
    if (!level) continue
    earned += criterion.weight * (level.score / topScore)
    counted += criterion.weight
  }

  if (counted <= 0) return 0
  return (earned / totalWeight) * 100
}

/** The band a percentage falls into. */
export function bandFor(total: number, bands: readonly GradeBand[] = DEFAULT_BANDS): GradeBand {
  const sorted = [...bands].sort((a, b) => b.min - a.min)
  for (const band of sorted) {
    if (total >= band.min) return band
  }
  return sorted[sorted.length - 1] ?? { min: 0, label: 'F' }
}

/* ------------------------------------------------------------------ curve */

export type CurveMethod = 'add' | 'percent-of-top' | 'z-score'

export interface CurveOptions {
  method: CurveMethod
  /** Points added to every score (method `add`). */
  addPoints: number
  /** Percentage of the maximum the top score should become (method `percent-of-top`). */
  topPercent: number
  /** The mean of the curved scores (method `z-score`). */
  targetMean: number
  /** The standard deviation of the curved scores (method `z-score`). */
  targetSd: number
  /** The maximum score for the assessment. */
  maxScore: number
}

export interface CurveStats {
  mean: number
  median: number
  sd: number
  min: number
  max: number
}

export interface CurveResult {
  method: CurveMethod
  original: number[]
  curved: number[]
  /** True when a curved score was pushed back inside the allowed range. */
  capped: boolean[]
  before: CurveStats
  after: CurveStats
  /** The scale factor applied, for the percentage-of-top method. */
  scaleFactor: number
}

/** Arithmetic mean. */
export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Population standard deviation. */
export function standardDeviation(values: number[]): number {
  if (values.length === 0) return 0
  const average = mean(values)
  const variance = values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

/** Median. */
export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

/** Summary statistics for a list of scores. */
export function describe(values: number[]): CurveStats {
  if (values.length === 0) return { mean: 0, median: 0, sd: 0, min: 0, max: 0 }
  return {
    mean: mean(values),
    median: median(values),
    sd: standardDeviation(values),
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

/**
 * Apply a curve to a set of scores.
 *
 * - `add` adds a flat number of points to every score.
 * - `percent-of-top` rescales the scores so the top score becomes
 *   `topPercent` of the maximum.
 * - `z-score` shifts and stretches the distribution so it has the requested
 *   mean and standard deviation.
 *
 * Curved scores are clamped into `0…maxScore`.
 */
export function applyCurve(scores: number[], options: CurveOptions): CurveResult {
  const max = options.maxScore > 0 ? options.maxScore : 100
  const curved: number[] = []
  const capped: boolean[] = []
  let scaleFactor = 1

  if (options.method === 'add') {
    for (const score of scores) {
      const raw = score + options.addPoints
      const clamped = Math.min(max, Math.max(0, raw))
      curved.push(clamped)
      capped.push(clamped !== raw)
    }
  } else if (options.method === 'percent-of-top') {
    const top = scores.length > 0 ? Math.max(...scores) : 0
    scaleFactor = top > 0 ? (max * options.topPercent) / 100 / top : 1
    for (const score of scores) {
      const raw = score * scaleFactor
      const clamped = Math.min(max, Math.max(0, raw))
      curved.push(clamped)
      capped.push(clamped !== raw)
    }
  } else {
    const average = mean(scores)
    const sd = standardDeviation(scores)
    for (const score of scores) {
      const raw = sd > 0 ? options.targetMean + ((score - average) / sd) * options.targetSd : options.targetMean
      const clamped = Math.min(max, Math.max(0, raw))
      curved.push(clamped)
      capped.push(clamped !== raw)
    }
  }

  return {
    method: options.method,
    original: [...scores],
    curved,
    capped,
    before: describe(scores),
    after: describe(curved),
    scaleFactor,
  }
}

export interface DistributionBand {
  label: string
  count: number
  /** Percentage of the class in this band. */
  share: number
}

/** Count how many scores fall into each letter band. */
export function gradeDistribution(
  scores: number[],
  maxScore: number,
  bands: readonly GradeBand[] = DEFAULT_BANDS,
): DistributionBand[] {
  const max = maxScore > 0 ? maxScore : 100
  const sorted = [...bands].sort((a, b) => b.min - a.min)
  const counts = new Map<string, number>()
  for (const band of sorted) counts.set(band.label, 0)

  for (const score of scores) {
    const percentage = (score / max) * 100
    const band = bandFor(percentage, sorted)
    counts.set(band.label, (counts.get(band.label) ?? 0) + 1)
  }

  const total = scores.length
  return sorted.map((band) => ({
    label: band.label,
    count: counts.get(band.label) ?? 0,
    share: total > 0 ? ((counts.get(band.label) ?? 0) / total) * 100 : 0,
  }))
}

/* --------------------------------------------------------------- schedule */

export interface ScheduleOptions {
  startDate: Date
  /** Minutes past midnight for the first session. */
  startClock: number
  /** Length of one session, in minutes. */
  sessionMinutes: number
  /** Length of a break, in minutes. */
  breakMinutes: number
  /** Minutes of work before each break. */
  focusMinutes: number
  /** How many sessions to plan. */
  sessionCount: number
  /** Days of the week to schedule on, `0` = Sunday. */
  days: number[]
}

export interface TimeBlock {
  kind: 'work' | 'break'
  start: number
  end: number
}

export interface PlannedSession {
  index: number
  date: Date
  start: number
  end: number
  blocks: TimeBlock[]
}

export interface ScheduleResult {
  sessions: PlannedSession[]
  error: string | null
  /** Total minutes of contact time across every session. */
  contactMinutes: number
  /** Total minutes of break time across every session. */
  breakMinutes: number
}

/**
 * Split one session into work blocks separated by breaks.
 *
 * A session of 90 minutes with a 45-minute focus block and a 15-minute
 * break becomes 45 work / 15 break / 30 work.
 */
export function sessionBlocks(
  sessionMinutes: number,
  focusMinutes: number,
  breakMinutes: number,
): TimeBlock[] {
  const blocks: TimeBlock[] = []
  const total = Math.max(0, Math.round(sessionMinutes))
  const focus = Math.max(1, Math.round(focusMinutes))
  const rest = Math.max(0, Math.round(breakMinutes))

  let cursor = 0
  while (cursor < total) {
    const workEnd = Math.min(total, cursor + focus)
    blocks.push({ kind: 'work', start: cursor, end: workEnd })
    cursor = workEnd
    if (cursor >= total) break
    if (rest > 0 && cursor + rest < total) {
      blocks.push({ kind: 'break', start: cursor, end: cursor + rest })
      cursor += rest
    }
  }

  return blocks
}

/**
 * Plan a run of sessions: one per chosen weekday, cycling through the
 * chosen days, starting on or after `startDate`.
 */
export function buildSchedule(options: ScheduleOptions): ScheduleResult {
  const errors: string[] = []
  if (!options.startDate || Number.isNaN(options.startDate.getTime())) {
    errors.push('Choose a valid start date.')
  }
  if (options.sessionMinutes <= 0) errors.push('Session length must be greater than zero.')
  if (options.sessionCount <= 0) errors.push('Plan at least one session.')
  if (options.days.length === 0) errors.push('Choose at least one day of the week.')

  if (errors.length > 0) {
    return { sessions: [], error: errors.join(' '), contactMinutes: 0, breakMinutes: 0 }
  }

  const days = [...options.days].sort((a, b) => a - b)
  const sessions: PlannedSession[] = []
  let cursor = new Date(options.startDate.getTime())

  for (let index = 0; index < options.sessionCount; index += 1) {
    // Move to the next chosen weekday.
    let guard = 0
    while (!days.includes(cursor.getDay()) && guard < 14) {
      cursor = addDays(cursor, 1)
      guard += 1
    }
    if (!days.includes(cursor.getDay())) break

    const blocks = sessionBlocks(options.sessionMinutes, options.focusMinutes, options.breakMinutes)
    const workMinutes = blocks
      .filter((block) => block.kind === 'work')
      .reduce((sum, block) => sum + (block.end - block.start), 0)
    const restMinutes = blocks
      .filter((block) => block.kind === 'break')
      .reduce((sum, block) => sum + (block.end - block.start), 0)

    sessions.push({
      index: index + 1,
      date: new Date(cursor.getTime()),
      start: options.startClock,
      end: options.startClock + workMinutes + restMinutes,
      blocks,
    })

    cursor = addDays(cursor, 1)
  }

  const contactMinutes = sessions.reduce(
    (sum, session) =>
      sum + session.blocks.filter((b) => b.kind === 'work').reduce((s, b) => s + (b.end - b.start), 0),
    0,
  )
  const breakMinutes = sessions.reduce(
    (sum, session) =>
      sum + session.blocks.filter((b) => b.kind === 'break').reduce((s, b) => s + (b.end - b.start), 0),
    0,
  )

  return { sessions, error: null, contactMinutes, breakMinutes }
}
