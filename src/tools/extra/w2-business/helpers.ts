/**
 * Pure helpers for the wave-two business tools.
 *
 * Everything in this module is deterministic and side-effect free: no React,
 * no DOM, no network. The tool components in this folder are thin shells that
 * collect input and render the results these functions produce, and the test
 * suite exercises the calculations directly.
 */

/* ------------------------------------------------------------------ */
/* Shared primitives                                                    */
/* ------------------------------------------------------------------ */

/** Collapse whitespace and lower-case a string for comparisons. */
export function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Split a string into whitespace-delimited words. */
export function wordList(value: string): string[] {
  return value.trim().split(/\s+/).filter(Boolean)
}

/** Parse a user-entered number, falling back when the text is not a number. */
export function toNumber(raw: string, fallback = 0): number {
  const cleaned = raw.trim().replace(/[,\s]/g, '')
  if (!cleaned) return fallback
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** Format an amount with two decimals and thousands separators. */
export function formatAmount(value: number, symbol = '$'): string {
  const safe = Number.isFinite(value) ? value : 0
  const negative = safe < 0
  const fixed = Math.abs(safe).toFixed(2)
  const [whole, fraction] = fixed.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${symbol}${grouped}.${fraction}`
}

/** Format a percentage with one decimal. */
export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${safe.toFixed(1)}%`
}

/** Round to a fixed number of decimals without floating-point drift. */
export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON) * factor) / factor
}

/** Capitalise the first letter, leaving the rest of the string untouched. */
export function capitalise(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

/** Lower-case the first letter (used for slots dropped mid-sentence). */
export function lowercaseFirst(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1)
}

/* ------------------------------------------------------------------ */
/* 1. Elevator pitch                                                    */
/* ------------------------------------------------------------------ */

export const PITCH_SECTIONS = [
  { key: 'problem', label: 'Problem', share: 0.3 },
  { key: 'solution', label: 'Solution', share: 0.3 },
  { key: 'proof', label: 'Proof', share: 0.25 },
  { key: 'ask', label: 'Ask', share: 0.15 },
] as const

export type PitchKey = (typeof PITCH_SECTIONS)[number]['key']

export interface PitchInput {
  product: string
  problem: string
  solution: string
  proof: string
  ask: string
  seconds: number
  wordsPerMinute: number
}

export interface PitchSectionResult {
  key: PitchKey
  label: string
  text: string
  chars: number
  budget: number
  delta: number
  over: boolean
  filled: boolean
}

export interface PitchResult {
  sections: PitchSectionResult[]
  script: string
  totalChars: number
  totalBudget: number
  wordCount: number
  targetWords: number
  estimatedSeconds: number
  verdict: 'too short' | 'on target' | 'too long'
}

/** Average characters per spoken word, including the trailing space. */
export const CHARS_PER_WORD = 6

/**
 * Assemble a pitch from the problem / solution / proof / ask template and
 * measure each section against its share of the character budget.
 */
export function estimatePitch(input: PitchInput): PitchResult {
  const wpm = input.wordsPerMinute > 0 ? input.wordsPerMinute : 140
  const seconds = input.seconds > 0 ? input.seconds : 30
  const targetWords = Math.max(1, Math.round((seconds / 60) * wpm))
  const totalBudget = targetWords * CHARS_PER_WORD

  const sections: PitchSectionResult[] = PITCH_SECTIONS.map((section) => {
    const text = input[section.key].trim()
    const budget = Math.round(totalBudget * section.share)
    const chars = text.length
    return {
      key: section.key,
      label: section.label,
      text,
      chars,
      budget,
      delta: chars - budget,
      over: chars > budget,
      filled: chars > 0,
    }
  })

  const totalChars = sections.reduce((sum, section) => sum + section.chars, 0)
  const script = sections
    .map((section) => section.text)
    .filter(Boolean)
    .join(' ')
  const wordCount = wordList(script).length
  const estimatedSeconds = Math.round((wordCount / wpm) * 60)

  const ratio = totalBudget > 0 ? totalChars / totalBudget : 0
  // A section that runs far past its own share makes the pitch unbalanced even
  // when the total happens to land near the budget.
  const unbalanced = sections.some((section) => section.chars > section.budget * 1.5)
  const verdict: PitchResult['verdict'] =
    ratio < 0.75 ? 'too short' : ratio > 1.1 || unbalanced ? 'too long' : 'on target'

  return {
    sections,
    script,
    totalChars,
    totalBudget,
    wordCount,
    targetWords,
    estimatedSeconds,
    verdict,
  }
}

/* ------------------------------------------------------------------ */
/* 2. Value proposition canvas                                          */
/* ------------------------------------------------------------------ */

export const CANVAS_FIELDS = [
  { key: 'customer', label: 'Customer', prompt: 'Who exactly is this for?' },
  { key: 'problem', label: 'Problem', prompt: 'What hurts today, in their words?' },
  { key: 'solution', label: 'Solution', prompt: 'What you offer, in plain words.' },
  { key: 'benefit', label: 'Benefit', prompt: 'The outcome the customer gets.' },
  { key: 'differentiator', label: 'Differentiator', prompt: 'Why you rather than the alternative.' },
] as const

export type CanvasKey = (typeof CANVAS_FIELDS)[number]['key']

export type ValueCanvas = Record<CanvasKey, string>

export interface ValueStatementResult {
  statement: string
  filled: CanvasKey[]
  missing: CanvasKey[]
  completeness: number
  hints: string[]
}

/**
 * Turn a filled-in value proposition canvas into a single paragraph.
 *
 * Each slot is placed in a sentence built for that slot, so a half-filled
 * canvas still reads as English rather than as a template with holes in it.
 */
export function buildValueStatement(canvas: ValueCanvas): ValueStatementResult {
  const filled: CanvasKey[] = []
  const missing: CanvasKey[] = []

  for (const field of CANVAS_FIELDS) {
    if (canvas[field.key].trim()) filled.push(field.key)
    else missing.push(field.key)
  }

  const sentences: string[] = []

  const customer = canvas.customer.trim()
  const problem = canvas.problem.trim()
  const solution = canvas.solution.trim()
  const benefit = canvas.benefit.trim()
  const differentiator = canvas.differentiator.trim()

  if (customer) sentences.push(`For ${customer}${problem ? `, ${lowercaseFirst(problem)}` : ''}.`)
  else if (problem) sentences.push(`${capitalise(problem)}.`)

  if (solution) sentences.push(`${capitalise(solution)}.`)

  if (benefit) sentences.push(`That means ${lowercaseFirst(benefit)}.`)

  if (differentiator) sentences.push(`Unlike ${lowercaseFirst(differentiator)}, it works differently.`)

  const statement = sentences.join(' ')

  const hints: string[] = []
  if (missing.length > 0) {
    const names = missing.map((key) => CANVAS_FIELDS.find((f) => f.key === key)?.label ?? key)
    hints.push(`Still empty: ${names.join(', ')}. Each one weakens the statement.`)
  }
  if (benefit && benefit.split(/\s+/).length < 4) {
    hints.push('The benefit reads thin — say what changes for the customer, not what the product has.')
  }
  if (differentiator && differentiator.split(/\s+/).length < 4) {
    hints.push('The differentiator reads thin — name the alternative you beat and how.')
  }

  return {
    statement,
    filled,
    missing,
    completeness: CANVAS_FIELDS.length > 0 ? filled.length / CANVAS_FIELDS.length : 0,
    hints,
  }
}

/* ------------------------------------------------------------------ */
/* 3. Ideal customer profile                                            */
/* ------------------------------------------------------------------ */

export type IcpDimensionKey = 'size' | 'industry' | 'role' | 'triggers' | 'objections'

export const ICP_DIMENSIONS: Array<{ key: IcpDimensionKey; label: string; hint: string }> = [
  { key: 'size', label: 'Size', hint: 'Employee headcount band that buys from you.' },
  { key: 'industry', label: 'Industry', hint: 'Sectors you sell into.' },
  { key: 'role', label: 'Role', hint: 'Job titles that hold the budget.' },
  { key: 'triggers', label: 'Triggers', hint: 'Events that make them start shopping.' },
  { key: 'objections', label: 'Objections', hint: 'What they push back on most.' },
]

export interface IcpDefinition {
  sizeMin: number
  sizeMax: number
  industry: string
  role: string
  triggers: string
  objections: string
  weights: Record<IcpDimensionKey, number>
}

export interface IcpCandidate {
  employees: number
  industry: string
  role: string
  triggers: string
  objections: string
}

export interface IcpDimensionScore {
  key: IcpDimensionKey
  label: string
  weight: number
  score: number
  detail: string
}

export interface IcpScore {
  overall: number
  verdict: 'Strong fit' | 'Good fit' | 'Partial fit' | 'Weak fit'
  dimensions: IcpDimensionScore[]
  matched: string[]
  missing: string[]
}

/** Split a comma or newline separated keyword list. */
export function keywordList(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((entry) => norm(entry))
    .filter(Boolean)
}

/** Jaccard-style token overlap between two texts, 0..1. */
export function tokenOverlap(a: string, b: string): number {
  const left = new Set(wordList(norm(a)))
  const right = new Set(wordList(norm(b)))
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  left.forEach((token) => {
    if (right.has(token)) shared += 1
  })
  return shared / (left.size + right.size - shared)
}

/**
 * Score one keyword dimension.
 *
 * The keywords inside a dimension are alternatives: a candidate that says
 * "ecommerce" satisfies an "software, ecommerce" industry filter. Full credit
 * goes to a verbatim hit, half credit to a strong token overlap, and the
 * dimension takes the best of its alternatives.
 */
function scoreKeywords(expected: string[], candidateText: string): { score: number; matched: string[]; missing: string[] } {
  if (expected.length === 0) {
    return { score: 0.5, matched: [], missing: [] }
  }
  const haystack = norm(candidateText)
  const matched: string[] = []
  const missing: string[] = []
  let best = 0
  for (const keyword of expected) {
    if (haystack.includes(keyword)) {
      best = Math.max(best, 1)
      matched.push(keyword)
      continue
    }
    if (tokenOverlap(keyword, candidateText) >= 0.5) {
      best = Math.max(best, 0.5)
      matched.push(keyword)
      continue
    }
    missing.push(keyword)
  }
  return { score: best, matched, missing }
}

/**
 * Score a candidate account against an ideal customer profile.
 *
 * Each dimension returns 0..1; the overall score is the weighted mean,
 * rescaled to 0..100.
 */
export function scoreIcpFit(icp: IcpDefinition, candidate: IcpCandidate): IcpScore {
  const matched: string[] = []
  const missing: string[] = []

  const sizeDetail = (() => {
    const min = Math.min(icp.sizeMin, icp.sizeMax)
    const max = Math.max(icp.sizeMin, icp.sizeMax)
    const size = candidate.employees
    if (size <= 0) return { score: 0, detail: 'No headcount supplied.' }
    if (size >= min && size <= max) {
      return { score: 1, detail: `${size} employees sits inside ${min}–${max}.` }
    }
    if (size < min) {
      const gap = min - size
      const relative = gap / Math.max(min, 1)
      const score = Math.max(0, 1 - relative)
      return {
        score,
        detail: `${size} employees is ${gap} below your ${min} floor.`,
      }
    }
    const gap = size - max
    const relative = gap / Math.max(max, 1)
    const score = Math.max(0, 1 - relative)
    return {
      score,
      detail: `${size} employees is ${gap} above your ${max} ceiling.`,
    }
  })()

  const industry = scoreKeywords(keywordList(icp.industry), candidate.industry)
  const role = scoreKeywords(keywordList(icp.role), candidate.role)
  const triggers = scoreKeywords(keywordList(icp.triggers), candidate.triggers)
  const objections = scoreKeywords(keywordList(icp.objections), candidate.objections)

  matched.push(...sizeDetail.score > 0 ? [`size band (${icp.sizeMin}–${icp.sizeMax})`] : [])
  matched.push(...industry.matched.map((k) => `industry: ${k}`))
  matched.push(...role.matched.map((k) => `role: ${k}`))
  matched.push(...triggers.matched.map((k) => `trigger: ${k}`))
  matched.push(...objections.matched.map((k) => `objection: ${k}`))

  // A dimension is only "missing" when nothing in it matched — the keywords
  // inside a dimension are alternatives, so an unmatched alternative is not a
  // gap the account needs to close.
  if (industry.score === 0) missing.push(...industry.missing.map((k) => `industry: ${k}`))
  if (role.score === 0) missing.push(...role.missing.map((k) => `role: ${k}`))
  if (triggers.score === 0) missing.push(...triggers.missing.map((k) => `trigger: ${k}`))
  if (objections.score === 0) missing.push(...objections.missing.map((k) => `objection: ${k}`))
  if (sizeDetail.score === 0) missing.push('size band')

  const dimensions: IcpDimensionScore[] = [
    { key: 'size', label: 'Size', weight: icp.weights.size, score: sizeDetail.score, detail: sizeDetail.detail },
    {
      key: 'industry',
      label: 'Industry',
      weight: icp.weights.industry,
      score: industry.score,
      detail: industry.matched.length
        ? `Matched ${industry.matched.join(', ')}.`
        : 'No industry overlap.',
    },
    {
      key: 'role',
      label: 'Role',
      weight: icp.weights.role,
      score: role.score,
      detail: role.matched.length ? `Matched ${role.matched.join(', ')}.` : 'No role overlap.',
    },
    {
      key: 'triggers',
      label: 'Triggers',
      weight: icp.weights.triggers,
      score: triggers.score,
      detail: triggers.matched.length
        ? `Matched ${triggers.matched.join(', ')}.`
        : 'No buying trigger found.',
    },
    {
      key: 'objections',
      label: 'Objections',
      weight: icp.weights.objections,
      score: objections.score,
      detail: objections.matched.length
        ? `Matched ${objections.matched.join(', ')}.`
        : 'None of your known objections came up.',
    },
  ]

  const totalWeight = dimensions.reduce((sum, dimension) => sum + Math.max(0, dimension.weight), 0)
  const weighted = dimensions.reduce(
    (sum, dimension) => sum + dimension.score * Math.max(0, dimension.weight),
    0,
  )
  const overall = totalWeight > 0 ? Math.round((weighted / totalWeight) * 100) : 0

  const verdict: IcpScore['verdict'] =
    overall >= 80 ? 'Strong fit' : overall >= 60 ? 'Good fit' : overall >= 40 ? 'Partial fit' : 'Weak fit'

  return { overall, verdict, dimensions, matched, missing }
}

/* ------------------------------------------------------------------ */
/* 4. Pricing tier comparator                                           */
/* ------------------------------------------------------------------ */

export interface PricingTier {
  name: string
  price: number
  features: string[]
  limits: Array<{ key: string; value: string }>
}

export interface TierComparisonRow {
  kind: 'feature' | 'limit'
  label: string
  present: boolean[]
  uniqueTo: number | null
  values: string[]
}

export interface TierComparison {
  rows: TierComparisonRow[]
  uniqueByTier: string[][]
  priceDeltas: number[]
  cheapestIndex: number
  cheapestPrice: number
}

/** Parse `key: value` lines (or bare lines) into limit pairs. */
export function parseLimits(raw: string): Array<{ key: string; value: string }> {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const index = line.indexOf(':')
      if (index === -1) return { key: line, value: '—' }
      const key = line.slice(0, index).trim()
      const value = line.slice(index + 1).trim()
      return { key: key || line, value: value || '—' }
    })
}

/**
 * Build the side-by-side comparison of pricing tiers, flagging the features
 * that only one tier offers.
 */
export function compareTiers(tiers: PricingTier[]): TierComparison {
  const featureLabels: string[] = []
  const seenFeatures = new Set<string>()
  tiers.forEach((tier) => {
    tier.features.forEach((feature) => {
      const label = feature.trim()
      if (!label) return
      const key = norm(label)
      if (seenFeatures.has(key)) return
      seenFeatures.add(key)
      featureLabels.push(label)
    })
  })

  const limitLabels: string[] = []
  const seenLimits = new Set<string>()
  tiers.forEach((tier) => {
    tier.limits.forEach((limit) => {
      const key = norm(limit.key)
      if (seenLimits.has(key)) return
      seenLimits.add(key)
      limitLabels.push(limit.key)
    })
  })

  const rows: TierComparisonRow[] = []

  featureLabels.forEach((label) => {
    const key = norm(label)
    const present = tiers.map((tier) => tier.features.some((feature) => norm(feature) === key))
    const hits = present.reduce<number[]>((acc, value, index) => (value ? [...acc, index] : acc), [])
    rows.push({
      kind: 'feature',
      label,
      present,
      uniqueTo: hits.length === 1 ? hits[0] : null,
      values: [],
    })
  })

  limitLabels.forEach((label) => {
    const key = norm(label)
    const values = tiers.map((tier) => {
      const found = tier.limits.find((limit) => norm(limit.key) === key)
      return found ? found.value : '—'
    })
    const present = values.map((value) => value !== '—')
    const hits = present.reduce<number[]>((acc, value, index) => (value ? [...acc, index] : acc), [])
    rows.push({
      kind: 'limit',
      label,
      present,
      uniqueTo: hits.length === 1 ? hits[0] : null,
      values,
    })
  })

  const uniqueByTier = tiers.map((_, index) =>
    rows.filter((row) => row.uniqueTo === index).map((row) => row.label),
  )

  const prices = tiers.map((tier) => tier.price)
  const cheapestIndex = prices.length > 0 ? prices.indexOf(Math.min(...prices)) : 0
  const cheapestPrice = prices.length > 0 ? Math.min(...prices) : 0
  const priceDeltas = prices.map((price) => round(price - cheapestPrice, 2))

  return { rows, uniqueByTier, priceDeltas, cheapestIndex, cheapestPrice }
}

/* ------------------------------------------------------------------ */
/* 5. Revenue share calculator                                          */
/* ------------------------------------------------------------------ */

export type ShareMode = 'percentage' | 'weight' | 'equal'

export interface Contributor {
  id: string
  name: string
  value: number
}

export interface ShareAllocation {
  id: string
  name: string
  weight: number
  effectivePercent: number
  exact: number
  cents: number
  amount: number
}

export interface ShareResult {
  allocations: ShareAllocation[]
  totalCents: number
  remainderCents: number
  remainderRecipient: string | null
  warning: string | null
}

/**
 * Split an amount between contributors.
 *
 * Shares are computed exactly, floored to whole cents, and the leftover
 * cents are handed to one explicitly chosen recipient rather than being
 * spread around silently.
 */
export function splitRevenue(
  total: number,
  contributors: Contributor[],
  mode: ShareMode,
  remainderIndex: number,
): ShareResult {
  const totalCents = Math.round((Number.isFinite(total) ? total : 0) * 100)

  if (contributors.length === 0) {
    return {
      allocations: [],
      totalCents,
      remainderCents: 0,
      remainderRecipient: null,
      warning: 'Add at least one contributor.',
    }
  }

  const weights = contributors.map((contributor) => {
    if (mode === 'equal') return 1
    const value = Number.isFinite(contributor.value) ? contributor.value : 0
    return Math.max(0, value)
  })

  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)

  let warning: string | null = null
  if (mode === 'equal') {
    warning = null
  } else if (weightSum <= 0) {
    warning = 'Every weight is zero, so the split falls back to an even division.'
    weights.forEach((_, index) => {
      weights[index] = 1
    })
  } else if (mode === 'percentage') {
    const sum = weights.reduce((sum, weight) => sum + weight, 0)
    if (Math.abs(sum - 100) > 0.001) {
      warning = `Percentages add up to ${round(sum, 2)}% — they have been normalised to 100%.`
    }
  }

  const effectiveSum = weights.reduce((sum, weight) => sum + weight, 0)

  const allocations: ShareAllocation[] = contributors.map((contributor, index) => {
    const weight = weights[index]
    const share = effectiveSum > 0 ? weight / effectiveSum : 0
    const exact = totalCents * share
    const cents = Math.floor(exact)
    return {
      id: contributor.id,
      name: contributor.name,
      weight,
      effectivePercent: round(share * 100, 4),
      exact: round(exact / 100, 6),
      cents,
      amount: cents / 100,
    }
  })

  const allocated = allocations.reduce((sum, allocation) => sum + allocation.cents, 0)
  const remainderCents = totalCents - allocated

  const safeIndex =
    remainderIndex >= 0 && remainderIndex < allocations.length ? remainderIndex : 0
  const recipient = remainderCents !== 0 ? allocations[safeIndex] : null
  if (recipient) recipient.cents += remainderCents
  allocations.forEach((allocation) => {
    allocation.amount = allocation.cents / 100
  })

  return {
    allocations,
    totalCents,
    remainderCents,
    remainderRecipient: recipient ? recipient.name : null,
    warning,
  }
}

/* ------------------------------------------------------------------ */
/* 6. Commission calculator                                             */
/* ------------------------------------------------------------------ */

export interface CommissionTier {
  threshold: number
  rate: number
}

export interface CommissionInput {
  sales: number
  baseRate: number
  tiers: CommissionTier[]
  target: number
  targetBonusRate: number
}

export interface CommissionLine {
  label: string
  amount: number
  rate: number
  commission: number
}

export interface CommissionResult {
  base: number
  lines: CommissionLine[]
  tierCommission: number
  bonus: number
  total: number
  effectiveRate: number
  attainment: number
  bonusEarned: boolean
}

/**
 * Work out commission from a base rate, optional marginal accelerator tiers
 * and a target bonus.
 *
 * A tier with threshold T and rate R pays R% on the sales *above* T and below
 * the next tier's threshold, so the tiers stack progressively.
 */
export function computeCommission(input: CommissionInput): CommissionResult {
  const sales = Number.isFinite(input.sales) ? Math.max(0, input.sales) : 0
  const baseRate = Number.isFinite(input.baseRate) ? Math.max(0, input.baseRate) : 0

  const tiers = [...input.tiers]
    .filter((tier) => Number.isFinite(tier.threshold) && Number.isFinite(tier.rate))
    .sort((a, b) => a.threshold - b.threshold)

  const base = sales * (baseRate / 100)

  const lines: CommissionLine[] = []
  tiers.forEach((tier, index) => {
    const next = tiers[index + 1]
    const upper = next ? next.threshold : Number.POSITIVE_INFINITY
    const slice = Math.max(0, Math.min(sales, upper) - tier.threshold)
    if (slice <= 0) return
    const commission = slice * (tier.rate / 100)
    lines.push({
      label:
        next === undefined
          ? `Accelerator over ${formatAmount(tier.threshold)}`
          : `Accelerator ${formatAmount(tier.threshold)}–${formatAmount(upper)}`,
      amount: slice,
      rate: tier.rate,
      commission,
    })
  })

  const tierCommission = lines.reduce((sum, line) => sum + line.commission, 0)

  const target = Number.isFinite(input.target) ? Math.max(0, input.target) : 0
  const attainment = target > 0 ? sales / target : 0
  const bonusEarned = target > 0 && sales >= target
  const bonus = bonusEarned ? target * ((input.targetBonusRate || 0) / 100) : 0

  const total = base + tierCommission + bonus

  return {
    base,
    lines,
    tierCommission,
    bonus,
    total,
    effectiveRate: sales > 0 ? (total / sales) * 100 : 0,
    attainment,
    bonusEarned,
  }
}

/* ------------------------------------------------------------------ */
/* 7. Labor cost calculator                                             */
/* ------------------------------------------------------------------ */

export interface LaborInput {
  hours: number
  rate: number
  overheadMultiplier: number
  units: number
}

export interface LaborResult {
  direct: number
  overhead: number
  total: number
  perUnit: number | null
  loadedHourlyRate: number
  overheadPercent: number
}

/**
 * Turn hours, an hourly rate and an overhead multiplier into a project cost
 * (and a per-unit cost when a unit count is supplied).
 */
export function computeLaborCost(input: LaborInput): LaborResult {
  const hours = Number.isFinite(input.hours) ? Math.max(0, input.hours) : 0
  const rate = Number.isFinite(input.rate) ? Math.max(0, input.rate) : 0
  const units = Number.isFinite(input.units) ? Math.max(0, input.units) : 0

  const multiplier =
    Number.isFinite(input.overheadMultiplier) && input.overheadMultiplier > 0
      ? input.overheadMultiplier
      : 1

  const direct = hours * rate
  const overhead = direct * (multiplier - 1)
  const total = direct + overhead
  const perUnit = units > 0 ? total / units : null
  const loadedHourlyRate = hours > 0 ? total / hours : 0
  const overheadPercent = direct > 0 ? (overhead / direct) * 100 : 0

  return { direct, overhead, total, perUnit, loadedHourlyRate, overheadPercent }
}

/* ------------------------------------------------------------------ */
/* 8. Invoice number generator                                          */
/* ------------------------------------------------------------------ */

export interface InvoiceConfig {
  prefix: string
  year: string
  includeYear: boolean
  separator: string
  padding: number
  start: number
  count: number
}

export interface InvoiceResult {
  numbers: string[]
  warnings: string[]
  nextNumber: string
  overflow: boolean
}

/** Render a single invoice number from a configuration and a sequence value. */
export function formatInvoiceNumber(config: InvoiceConfig, sequence: number): string {
  const parts: string[] = []
  const prefix = config.prefix.trim()
  if (prefix) parts.push(prefix)
  if (config.includeYear && config.year.trim()) parts.push(config.year.trim())
  const width = Math.max(1, Math.min(12, Math.round(config.padding) || 1))
  const digits = String(Math.max(0, Math.floor(sequence))).padStart(width, '0')
  parts.push(digits)
  const separator = config.separator === '' ? '-' : config.separator
  return parts.join(separator)
}

/** Generate a block of sequential invoice numbers plus a preview of the next. */
export function generateInvoiceNumbers(config: InvoiceConfig): InvoiceResult {
  const warnings: string[] = []
  const count = Math.max(1, Math.min(200, Math.round(config.count) || 1))
  const start = Math.max(0, Math.floor(config.start) || 0)

  const numbers: string[] = []
  for (let index = 0; index < count; index += 1) {
    numbers.push(formatInvoiceNumber(config, start + index))
  }

  const width = Math.max(1, Math.min(12, Math.round(config.padding) || 1))
  const last = start + count - 1
  const overflow = String(last).length > width
  if (overflow) {
    warnings.push(
      `Padding of ${width} digits is too small for ${last} — the numbers will grow past their padding.`,
    )
  }
  if (start === 0) {
    warnings.push('You are starting at 0. Most issuers start at 1.')
  }

  return {
    numbers,
    warnings,
    nextNumber: formatInvoiceNumber(config, last + 1),
    overflow,
  }
}

/* ------------------------------------------------------------------ */
/* 9. Expense category splitter                                         */
/* ------------------------------------------------------------------ */

export interface ExpenseItem {
  id: string
  description: string
  amount: number
}

export interface ExpenseBucket {
  id: string
  name: string
  keyword: string
  percentage: number
}

export type ExpenseMode = 'rule' | 'proportional'

export interface ExpenseAllocation {
  expenseId: string
  bucketId: string
  amount: number
}

export interface ExpenseBucketTotal {
  bucketId: string
  name: string
  keyword: string
  targetPercent: number
  total: number
  actualPercent: number
  variance: number
  count: number
}

export interface ExpenseSplitResult {
  allocations: ExpenseAllocation[]
  bucketTotals: ExpenseBucketTotal[]
  unallocated: number
  total: number
  warnings: string[]
}

export const UNALLOCATED_BUCKET = '__unallocated__'

/**
 * Allocate a list of expenses into percentage buckets.
 *
 * `rule` mode assigns each expense to the first bucket whose keyword appears
 * in its description. `proportional` mode spreads every expense across the
 * buckets in proportion to their target percentages.
 */
export function splitExpenses(
  expenses: ExpenseItem[],
  buckets: ExpenseBucket[],
  mode: ExpenseMode,
): ExpenseSplitResult {
  const warnings: string[] = []
  const total = expenses.reduce((sum, expense) => sum + Math.max(0, expense.amount), 0)

  const targetSum = buckets.reduce((sum, bucket) => sum + Math.max(0, bucket.percentage), 0)
  if (buckets.length > 0 && Math.abs(targetSum - 100) > 0.01) {
    warnings.push(
      `Target percentages add up to ${round(targetSum, 2)}% — they have been normalised to 100%.`,
    )
  }
  const effectiveSum = targetSum > 0 ? targetSum : 100

  const allocations: ExpenseAllocation[] = []
  const totals = new Map<string, number>()
  const counts = new Map<string, number>()
  let unallocated = 0

  if (mode === 'rule') {
    expenses.forEach((expense) => {
      const amount = Math.max(0, expense.amount)
      const description = norm(expense.description)
      const bucket =
        buckets.find((candidate) => {
          const keyword = norm(candidate.keyword || candidate.name)
          return keyword.length > 0 && description.includes(keyword)
        }) ?? null

      if (bucket) {
        allocations.push({ expenseId: expense.id, bucketId: bucket.id, amount })
        totals.set(bucket.id, (totals.get(bucket.id) ?? 0) + amount)
        counts.set(bucket.id, (counts.get(bucket.id) ?? 0) + 1)
      } else {
        allocations.push({ expenseId: expense.id, bucketId: UNALLOCATED_BUCKET, amount })
        unallocated += amount
      }
    })
  } else {
    expenses.forEach((expense) => {
      const amount = Math.max(0, expense.amount)
      if (buckets.length === 0) {
        allocations.push({ expenseId: expense.id, bucketId: UNALLOCATED_BUCKET, amount })
        unallocated += amount
        return
      }
      let allocated = 0
      buckets.forEach((bucket, index) => {
        const share = Math.max(0, bucket.percentage) / effectiveSum
        const slice = index === buckets.length - 1 ? amount - allocated : amount * share
        const safe = Math.max(0, slice)
        allocations.push({ expenseId: expense.id, bucketId: bucket.id, amount: safe })
        totals.set(bucket.id, (totals.get(bucket.id) ?? 0) + safe)
        counts.set(bucket.id, (counts.get(bucket.id) ?? 0) + 1)
        allocated += safe
      })
    })
  }

  const bucketTotals: ExpenseBucketTotal[] = buckets.map((bucket) => {
    const bucketTotal = round(totals.get(bucket.id) ?? 0, 2)
    const actualPercent = total > 0 ? (bucketTotal / total) * 100 : 0
    return {
      bucketId: bucket.id,
      name: bucket.name,
      keyword: bucket.keyword,
      targetPercent: round((Math.max(0, bucket.percentage) / effectiveSum) * 100, 2),
      total: bucketTotal,
      actualPercent: round(actualPercent, 2),
      variance: round(actualPercent - (Math.max(0, bucket.percentage) / effectiveSum) * 100, 2),
      count: counts.get(bucket.id) ?? 0,
    }
  })

  return { allocations, bucketTotals, unallocated: round(unallocated, 2), total: round(total, 2), warnings }
}

/* ------------------------------------------------------------------ */
/* 10. Customer objection handler                                       */
/* ------------------------------------------------------------------ */

export interface ObjectionCategory {
  id: string
  label: string
  keywords: string[]
  acknowledge: (objection: string, product: string) => string
  diagnose: (product: string) => string
  address: (objection: string, product: string, proof: string) => string
  nextStep: (product: string) => string
}

export const OBJECTION_CATEGORIES: ObjectionCategory[] = [
  {
    id: 'price',
    label: 'Price / budget',
    keywords: ['price', 'expensive', 'cost', 'budget', 'afford', 'cheap', 'discount', 'pricing', 'money'],
    acknowledge: (objection, product) =>
      `That is fair — "${objection}" is usually about value, not about ${product}.`,
    diagnose: () =>
      'What would the budget need to look like for this to be an easy yes, and what is it being compared against?',
    address: (objection, _product, proof) =>
      `The honest answer to "${objection}" is the cost of not solving it. ${proof || '[Insert a measured saving, payback period or ROI figure here]'} I would rather show you that number than argue about the sticker price.`,
    nextStep: () =>
      'Offer a costed comparison against the current alternative, with the payback period written down, and agree a single number to test it against.',
  },
  {
    id: 'timing',
    label: 'Timing / priority',
    keywords: ['timing', 'later', 'quarter', 'next month', 'busy', 'wait', 'postpone', 'priority', 'soon', 'year end'],
    acknowledge: (objection, product) =>
      `"${objection}" sounds like a sequencing decision rather than a verdict on ${product}.`,
    diagnose: () =>
      'What would have to happen in your quarter for this to become the priority it is currently not?',
    address: (_objection, _product, proof) =>
      `If it is about timing rather than fit, we can talk about sequencing. ${proof || '[Insert evidence that early adopters got ahead here]'} What would it take for a smaller starting scope to fit this quarter instead?`,
    nextStep: () =>
      'Offer a phased or pilot-sized start with a fixed end date, so the work proves itself inside the window they actually care about.',
  },
  {
    id: 'trust',
    label: 'Trust / risk',
    keywords: ['trust', 'scam', 'risky', 'risk', 'proof', 'reference', 'guarantee', 'burned', 'reviews', 'reliable'],
    acknowledge: (objection) =>
      `I can see why "${objection}" would come up — you have to take someone's word for a new thing like this.`,
    diagnose: () =>
      'Who else would you want to hear from before you made a call like this?',
    address: (objection, _product, proof) =>
      `The best answer to "${objection}" is evidence you can check. ${proof || '[Insert a named customer reference, a security review or a guarantee here]'} I would rather you checked that than took my word for it.`,
    nextStep: () =>
      'Send a named reference or a trial you can verify yourself, and put a written guarantee or a walk-away clause in writing.',
  },
  {
    id: 'authority',
    label: 'Authority / decision process',
    keywords: ['boss', 'manager', 'partner', 'board', 'decision', 'authority', 'approval', 'committee', 'procurement', 'legal'],
    acknowledge: (objection) =>
      `That makes sense — "${objection}" usually means the decision is not yours alone.`,
    diagnose: () =>
      'Who else signs this off, and what will each of them be measured on?',
    address: (objection, _product, proof) =>
      `If the concern is "${objection}", we can build the business case for the people who actually decide it. ${proof || '[Insert the metric each stakeholder is measured on here]'} I would rather present it in their language than mine.`,
    nextStep: () =>
      'Ask for one 20-minute session with the decision-maker, and send a one-page summary they can read without you in the room.',
  },
  {
    id: 'need',
    label: 'Need / priority',
    keywords: ['need', 'not sure', 'working fine', 'existing', 'nice to have', 'maybe', 'unnecessary', 'why do we'],
    acknowledge: (objection) =>
      `"${objection}" is the most honest kind of pushback — it means the case has not landed yet.`,
    diagnose: () =>
      'What happens in a normal month if nothing here changes at all?',
    address: (_objection, _product, proof) =>
      `Rather than push, let us price the status quo. ${proof || '[Insert the cost of the current manual process here]'} If the number does not move, I will tell you this is not worth buying yet.`,
    nextStep: () =>
      'Do a short cost-of-avoidance exercise on their current process, and agree the threshold at which the problem becomes worth solving.',
  },
  {
    id: 'competition',
    label: 'Competition / alternatives',
    keywords: ['competitor', 'alternative', 'incumbent', 'versus', 'vs', 'other vendor', 'also considering', 'open source', 'free'],
    acknowledge: (objection) =>
      `Comparing options is the right instinct — "${objection}" is a reasonable thing to weigh up.`,
    diagnose: () =>
      'What are you comparing us against, and what has already ruled the others out?',
    address: (_objection, _product, proof) =>
      `Rather than dismiss the alternative, let us set them side by side on the criteria that matter to you. ${proof || '[Insert the one criterion where we win clearly here]'} If they win on more than one, I will say so.`,
    nextStep: () =>
      'Agree a written comparison on your top three criteria, with a like-for-like pilot on each so the answer comes from use, not from a pitch.',
  },
  {
    id: 'fit',
    label: 'Product fit / features',
    keywords: ['feature', 'support', 'missing', 'requirement', 'integrat', 'custom', 'does not do', 'doesnt do', 'flexib'],
    acknowledge: (objection) =>
      `Good — "${objection}" is specific, and specific is something we can work with.`,
    diagnose: () =>
      'Which of those gaps would block you entirely, and which would simply be annoying?',
    address: (_objection, _product, proof) =>
      `Let us separate the blocker from the wish-list. ${proof || '[Insert what you already do for this exact gap here]'} If one item is a genuine blocker, I would rather scope a version around it than talk you into something that almost fits.`,
    nextStep: () =>
      'Get the requirement written down, mark the one item that is genuinely blocking, and scope a proof around that single need.',
  },
  {
    id: 'general',
    label: 'General pushback',
    keywords: [],
    acknowledge: (objection) =>
      `Thanks for being straight with me about "${objection}" — I would rather understand it than talk past it.`,
    diagnose: () =>
      'What is the part of that you would most like to see resolved before you go any further?',
    address: (objection, _product, proof) =>
      `Let me take "${objection}" seriously rather than answer it with a brochure. ${proof || '[Insert your strongest relevant piece of evidence here]'} What would you need to see to be comfortable?`,
    nextStep: () =>
      'Ask what would make this a clear yes, write that down, and agree one concrete next step that answers it.',
  },
]

export interface ObjectionResult {
  category: ObjectionCategory
  matched: string[]
  acknowledge: string
  diagnose: string
  address: string
  nextStep: string
  script: string
}

/** Classify an objection against the keyword table. */
export function classifyObjection(objection: string): { category: ObjectionCategory; matched: string[] } {
  const haystack = norm(objection)
  let best: ObjectionCategory = OBJECTION_CATEGORIES[OBJECTION_CATEGORIES.length - 1]
  let bestHits: string[] = []

  for (const category of OBJECTION_CATEGORIES) {
    if (category.keywords.length === 0) continue
    const hits = category.keywords.filter((keyword) => haystack.includes(keyword))
    if (hits.length > bestHits.length) {
      best = category
      bestHits = hits
    }
  }

  return { category: best, matched: bestHits }
}

/**
 * Build a structured response from the LAER framework — Listen, Acknowledge,
 * Explore, Respond — plus a concrete next step.
 *
 * The text is assembled from templates, so it deliberately leaves bracketed
 * slots where the seller's own evidence belongs rather than inventing facts.
 */
export function buildObjectionResponse(
  objection: string,
  product: string,
  proof: string,
  categoryOverride?: string,
): ObjectionResult {
  const trimmed = objection.trim()
  const detected = classifyObjection(trimmed)
  const category =
    (categoryOverride &&
      OBJECTION_CATEGORIES.find((candidate) => candidate.id === categoryOverride)) ||
    detected.category

  const productName = product.trim() || 'the product'
  const proofText = proof.trim()

  const acknowledge = category.acknowledge(trimmed || 'that', productName)
  const diagnose = category.diagnose(productName)
  const address = category.address(trimmed || 'that', productName, proofText)
  const nextStep = category.nextStep(productName)

  const script = [
    `1. Acknowledge — ${acknowledge}`,
    `2. Diagnose — ${diagnose}`,
    `3. Address — ${address}`,
    `4. Next step — ${nextStep}`,
  ].join('\n\n')

  return {
    category,
    matched: detected.matched,
    acknowledge,
    diagnose,
    address,
    nextStep,
    script,
  }
}
