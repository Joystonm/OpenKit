/**
 * Pure maths for the weighted decision matrix.
 *
 * Criteria carry a weight, options carry a score against every criterion,
 * and the tool multiplies the two together to get a weighted total.
 */

/** One criterion and how much it matters. */
export interface Criterion {
  name: string
  /** How important the criterion is. Weights do not have to add up to 100. */
  weight: number
}

/** One option and its scores. */
export interface DecisionOption {
  name: string
  /** One score per criterion, in the same order as the criteria. */
  scores: number[]
}

/** A scored option. */
export interface ScoredOption {
  name: string
  /** Sum of score × weight across every criterion. */
  total: number
  /** The total as a percentage of the best possible total. */
  percent: number
  /** The contribution of each criterion, in criteria order. */
  breakdown: { criterion: string; weight: number; score: number; weighted: number }[]
  /** 1-based rank. */
  rank: number
}

/** The whole matrix. */
export interface DecisionResult {
  rows: ScoredOption[]
  /** The winner. */
  winner: ScoredOption | null
  /** The option in second place. */
  runnerUp: ScoredOption | null
  /** The gap between the winner and the runner-up, in points. */
  gap: number
  /** The gap as a percentage of the winner's total. */
  gapPercent: number
  /** True when the top two are close enough that the choice is a toss-up. */
  closeCall: boolean
  /** The best possible total across all options. */
  maxPossible: number
  /** The total weight of all criteria. */
  totalWeight: number
  /** Problems found while reading the input. */
  warnings: string[]
}

/** Read criteria as `Criterion name | weight`. */
export function parseCriteria(text: string): {
  criteria: Criterion[]
  invalid: string[]
} {
  const criteria: Criterion[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line.split('|').map((part) => part.trim())
    const name = parts[0]
    if (!name) continue

    const weight = parts[1] ? Number(parts[1]) : Number.NaN
    if (!Number.isFinite(weight) || weight <= 0) {
      invalid.push(`"${line}" needs a weight above zero — use "Reliability | 30".`)
      continue
    }

    criteria.push({ name, weight })
  }

  return { criteria, invalid }
}

/**
 * Read options as `Option name | score | score | ...`, one score per
 * criterion in the order the criteria were listed.
 */
export function parseOptions(
  text: string,
  criteriaCount: number,
): { options: DecisionOption[]; invalid: string[] } {
  const options: DecisionOption[] = []
  const invalid: string[] = []

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line.split('|').map((part) => part.trim())
    const name = parts[0]
    if (!name) continue

    const scores = parts.slice(1).map((part) => {
      const value = Number(part)
      return Number.isFinite(value) ? value : null
    })

    if (scores.length !== criteriaCount) {
      invalid.push(
        `"${name}" has ${scores.length} score(s) but there are ${criteriaCount} criteria.`,
      )
      continue
    }

    const bad = scores.findIndex((score) => score === null)
    if (bad >= 0) {
      invalid.push(`"${name}" has a score that is not a number (criterion ${bad + 1}).`)
      continue
    }

    options.push({
      name,
      scores: scores as number[],
    })
  }

  return { options, invalid }
}

/**
 * Score every option against the weighted criteria.
 *
 * The gap between the winner and the runner-up is reported in points and as
 * a percentage, and a gap under 5% is flagged as a close call.
 */
export function scoreMatrix(
  criteria: Criterion[],
  options: DecisionOption[],
  maxScore = 10,
): DecisionResult {
  const warnings: string[] = []
  const totalWeight = criteria.reduce((total, criterion) => total + criterion.weight, 0)
  const maxPossible =
    maxScore > 0 ? criteria.reduce((total, criterion) => total + criterion.weight, 0) * maxScore : 0

  if (criteria.length === 0) warnings.push('Add at least one criterion with a weight.')
  if (options.length < 2) warnings.push('Add at least two options to compare.')

  const rows: ScoredOption[] = options.map((option) => {
    const breakdown = criteria.map((criterion, index) => {
      const score = option.scores[index] ?? 0
      return {
        criterion: criterion.name,
        weight: criterion.weight,
        score,
        weighted: score * criterion.weight,
      }
    })

    const total = breakdown.reduce((sum, entry) => sum + entry.weighted, 0)
    return {
      name: option.name,
      total,
      percent: maxPossible > 0 ? (total / maxPossible) * 100 : 0,
      breakdown,
      rank: 0,
    }
  })

  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  const ranked = rows.map((row, index) => ({ ...row, rank: index + 1 }))

  const winner = ranked[0] ?? null
  const runnerUp = ranked[1] ?? null
  const gap = winner && runnerUp ? winner.total - runnerUp.total : 0
  const gapPercent = winner && winner.total > 0 ? (gap / winner.total) * 100 : 0

  return {
    rows: ranked,
    winner,
    runnerUp,
    gap,
    gapPercent,
    closeCall: gapPercent > 0 && gapPercent < 5,
    maxPossible,
    totalWeight,
    warnings,
  }
}
