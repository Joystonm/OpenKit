/**
 * Pure maths for the work estimate generator.
 *
 * Every multiplier used here is written down in one place so the tool can
 * show the user exactly how the number was reached.
 */

/** One line of a task breakdown. */
export interface EstimateTask {
  name: string
  /** The hours you think it will take on its own. */
  baseHours: number
  /** A 1–5 rating of how well you know the work. */
  complexity: number
}

/** The multiplier table for each complexity rating. */
export interface ComplexityBand {
  rating: number
  label: string
  /** Hours as a multiple of the base estimate. */
  low: number
  /** The most likely number of hours. */
  likely: number
  /** Hours in the worst case. */
  high: number
}

/** Every band, from "certain" to "unknown". */
export const COMPLEXITY_BANDS: ComplexityBand[] = [
  { rating: 1, label: 'Certain — done this before', low: 0.8, likely: 1, high: 1.4 },
  { rating: 2, label: 'Simple — small unknowns', low: 0.9, likely: 1.1, high: 1.6 },
  { rating: 3, label: 'Medium — some unknowns', low: 1, likely: 1.3, high: 2 },
  { rating: 4, label: 'Complex — lots of unknowns', low: 1.2, likely: 1.6, high: 2.8 },
  { rating: 5, label: 'Unknown — barely scoped', low: 1.5, likely: 2.2, high: 4 },
]

/** Find the band for a complexity rating, defaulting to the medium band. */
export function bandFor(complexity: number): ComplexityBand {
  const rounded = Math.min(5, Math.max(1, Math.round(complexity)))
  return COMPLEXITY_BANDS.find((band) => band.rating === rounded) ?? COMPLEXITY_BANDS[2]
}

/** One line of the finished estimate. */
export interface EstimateRow {
  name: string
  baseHours: number
  complexity: number
  bandLabel: string
  lowHours: number
  likelyHours: number
  highHours: number
}

/** The whole estimate. */
export interface EffortEstimate {
  rows: EstimateRow[]
  /** Total base hours before any multipliers. */
  baseHours: number
  /** Hours after the complexity multipliers, before overheads. */
  adjustedHours: number
  /** Hours after overhead and contingency. */
  likelyHours: number
  /** The low end of the range. */
  lowHours: number
  /** The high end of the range. */
  highHours: number
  /** Likely hours as days. */
  likelyDays: number
  lowDays: number
  highDays: number
  /** The multiplier applied for meetings, email and admin. */
  overheadMultiplier: number
  /** The multiplier applied for the unknown unknowns. */
  contingencyMultiplier: number
  /** Hours per working day used for the day figures. */
  hoursPerDay: number
  /** True when the high end is far above the likely figure. */
  wideRange: boolean
}

/** The overhead and contingency multipliers applied on top of the task hours. */
export const OVERHEAD_MULTIPLIER = 1.15
export const CONTINGENCY_MULTIPLIER = 1.2

/** Read tasks as `Task name | 8 | 3`. */
export function parseEstimateTasks(text: string): {
  tasks: EstimateTask[]
  invalid: string[]
} {
  const tasks: EstimateTask[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line.split('|').map((part) => part.trim())
    const name = parts[0]
    if (!name) continue

    const baseHours = parts[1] ? Number(parts[1]) : Number.NaN
    if (!Number.isFinite(baseHours) || baseHours <= 0) {
      invalid.push(`"${line}" needs a base estimate in hours — use "Task name | 8 | 3".`)
      continue
    }

    const complexity = parts[2] ? Number(parts[2]) : 3
    if (!Number.isFinite(complexity) || complexity < 1 || complexity > 5) {
      invalid.push(`"${line}" has an unknown rating — use 1 to 5.`)
      continue
    }

    tasks.push({ name, baseHours, complexity: Math.round(complexity) })
  }

  return { tasks, invalid }
}

/**
 * Turn a task breakdown into an hour and day estimate with a range.
 *
 * The range comes from the complexity rating: each task carries its own
 * low/likely/high multiplier, and the totals are then scaled by an overhead
 * multiplier (meetings, email, admin) and a contingency multiplier for the
 * things nobody has thought of yet.
 */
export function estimateEffort(
  tasks: EstimateTask[],
  hoursPerDay = 6,
  overheadMultiplier = OVERHEAD_MULTIPLIER,
  contingencyMultiplier = CONTINGENCY_MULTIPLIER,
): EffortEstimate {
  const safeHoursPerDay = hoursPerDay > 0 ? hoursPerDay : 6

  const rows: EstimateRow[] = tasks.map((task) => {
    const band = bandFor(task.complexity)
    return {
      name: task.name,
      baseHours: task.baseHours,
      complexity: task.complexity,
      bandLabel: band.label,
      lowHours: task.baseHours * band.low,
      likelyHours: task.baseHours * band.likely,
      highHours: task.baseHours * band.high,
    }
  })

  const baseHours = rows.reduce((total, row) => total + row.baseHours, 0)
  const adjustedHours = rows.reduce((total, row) => total + row.likelyHours, 0)

  const likelyHours = adjustedHours * overheadMultiplier * contingencyMultiplier
  const lowHours =
    rows.reduce((total, row) => total + row.lowHours, 0) * overheadMultiplier
  const highHours =
    rows.reduce((total, row) => total + row.highHours, 0) *
    overheadMultiplier *
    contingencyMultiplier

  return {
    rows,
    baseHours,
    adjustedHours,
    likelyHours,
    lowHours,
    highHours,
    likelyDays: likelyHours / safeHoursPerDay,
    lowDays: lowHours / safeHoursPerDay,
    highDays: highHours / safeHoursPerDay,
    overheadMultiplier,
    contingencyMultiplier,
    hoursPerDay: safeHoursPerDay,
    wideRange: highHours > likelyHours * 1.5,
  }
}

/** Round to one decimal place for display. */
export function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** Round to two decimal places for display. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100
}
