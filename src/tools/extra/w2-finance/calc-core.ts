/**
 * Pure calculation helpers for the wave-two finance tools — loans, savings
 * and interest.
 *
 * Everything in this file is deterministic and framework-free, so the numbers
 * can be unit-tested directly. The components in this folder only deal with
 * state and presentation.
 *
 * No network access and no live data: every figure comes from the numbers
 * the user types in.
 */

/* ------------------------------------------------------------------ */
/* Small numeric helpers                                               */
/* ------------------------------------------------------------------ */

/** Round to a fixed number of decimals. */
export function round(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return value
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON) * factor) / factor
}

/** Parse a user-entered string into a number. Blank or nonsense gives NaN. */
export function toNumber(value: string): number {
  const trimmed = value.trim()
  if (trimmed === '') return Number.NaN
  const parsed = Number(trimmed.replace(/,/g, ''))
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

/** True when the value is a usable positive number. */
export function isPositive(value: number): boolean {
  return Number.isFinite(value) && value > 0
}

/** Add whole months to a date, clamping to the end of short months. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime())
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() + months)
  const daysInMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(day, daysInMonth))
  return result
}

/* ------------------------------------------------------------------ */
/* Loans and amortisation                                               */
/* ------------------------------------------------------------------ */

/** One line of an amortisation schedule. */
export interface ScheduleRow {
  period: number
  openingBalance: number
  interest: number
  payment: number
  principal: number
  closingBalance: number
  cumulativeInterest: number
}

/** The result of running a loan down to zero. */
export interface AmortisationSchedule {
  rows: ScheduleRow[]
  /** Number of payments taken. */
  periods: number
  totalInterest: number
  totalPaid: number
  /** The regular instalment that was used. */
  scheduledPayment: number
  /** The last (usually smaller) instalment. */
  finalPayment: number
  /** True when the schedule hit the period cap before clearing the balance. */
  capped: boolean
}

/**
 * The level instalment that clears a loan over a fixed number of periods.
 *
 * `M = P·r·(1+r)^n / ((1+r)^n − 1)` — the standard annuity formula.
 */
export function levelPayment(principal: number, ratePerPeriod: number, periods: number): number {
  if (!(principal > 0) || !(periods > 0)) return 0
  if (ratePerPeriod === 0) return principal / periods
  const growth = (1 + ratePerPeriod) ** periods
  return (principal * ratePerPeriod * growth) / (growth - 1)
}

/**
 * The present value of a stream of level payments: `P = M·(1 − (1+r)^−n)/r`.
 */
export function annuityPresentValue(payment: number, ratePerPeriod: number, periods: number): number {
  if (!(periods > 0)) return 0
  if (ratePerPeriod === 0) return payment * periods
  return (payment * (1 - (1 + ratePerPeriod) ** -periods)) / ratePerPeriod
}

/**
 * How many periods it takes to clear `principal` with `payment`.
 *
 * Returns `Infinity` when the payment never covers the interest.
 */
export function payoffPeriods(principal: number, ratePerPeriod: number, payment: number): number {
  if (!(principal > 0) || !(payment > 0)) return Number.POSITIVE_INFINITY
  if (ratePerPeriod === 0) return principal / payment
  if (payment <= principal * ratePerPeriod) return Number.POSITIVE_INFINITY
  return -Math.log(1 - (ratePerPeriod * principal) / payment) / Math.log(1 + ratePerPeriod)
}

/**
 * Build a period-by-period amortisation schedule.
 *
 * Interest is charged on the opening balance of each period; the final
 * instalment is trimmed to the exact amount still owing.
 */
export function buildAmortisation(options: {
  principal: number
  annualRatePct: number
  periodsPerYear: number
  payment: number
  maxPeriods?: number
}): AmortisationSchedule {
  const rate = options.annualRatePct / 100 / options.periodsPerYear
  const maxPeriods = options.maxPeriods ?? 1200
  const rows: ScheduleRow[] = []
  let balance = options.principal
  let totalInterest = 0
  let totalPaid = 0
  let period = 0
  let finalPayment = 0

  while (balance > 0.005 && period < maxPeriods) {
    period += 1
    const opening = balance
    const interest = opening * rate
    const payment = Math.min(options.payment, opening + interest)
    if (!(payment > 0)) break
    balance = opening + interest - payment
    totalInterest += interest
    totalPaid += payment
    finalPayment = payment
    rows.push({
      period,
      openingBalance: opening,
      interest,
      payment,
      principal: payment - interest,
      closingBalance: Math.max(balance, 0),
      cumulativeInterest: totalInterest,
    })
  }

  return {
    rows,
    periods: period,
    totalInterest,
    totalPaid,
    scheduledPayment: options.payment,
    finalPayment,
    capped: period >= maxPeriods && balance > 0.005,
  }
}

/* ------------------------------------------------------------------ */
/* Savings goals                                                       */
/* ------------------------------------------------------------------ */

/** The outcome of a savings-goal projection. */
export interface SavingsGoalResult {
  /** Months needed to reach the goal. */
  months: number
  reached: boolean
  totalContributions: number
  interestEarned: number
  finalBalance: number
  /** How much is still missing when the goal is not reached. */
  shortfall: number
  /** Months in one compounding period. */
  monthsPerCompound: number
}

/**
 * Project a savings account month by month until the goal is met.
 *
 * Interest accrues on the opening balance of each month and is credited at
 * the end of each compounding period; the monthly contribution is added at
 * the end of the month.
 */
export function savingsGoal(options: {
  goal: number
  startingBalance: number
  monthlyContribution: number
  annualRatePct: number
  compoundsPerYear: number
  maxMonths?: number
}): SavingsGoalResult {
  const maxMonths = options.maxMonths ?? 1200
  const annual = options.annualRatePct / 100
  const compounds = Math.max(1, Math.round(options.compoundsPerYear))
  const monthsPerCompound = 12 / compounds
  const monthlyRate = annual / 12

  let balance = options.startingBalance
  let accrued = 0
  let months = 0
  let totalContributions = 0
  let interestEarned = 0

  if (balance >= options.goal) {
    return {
      months: 0,
      reached: true,
      totalContributions: 0,
      interestEarned: 0,
      finalBalance: balance,
      shortfall: 0,
      monthsPerCompound,
    }
  }

  while (months < maxMonths) {
    months += 1
    accrued += balance * monthlyRate
    if (months % monthsPerCompound === 0) {
      balance += accrued
      interestEarned += accrued
      accrued = 0
    }
    balance += options.monthlyContribution
    totalContributions += options.monthlyContribution
    if (balance >= options.goal) break
  }

  return {
    months,
    reached: balance >= options.goal,
    totalContributions,
    interestEarned,
    finalBalance: balance,
    shortfall: Math.max(options.goal - balance, 0),
    monthsPerCompound,
  }
}

/* ------------------------------------------------------------------ */
/* Simple versus compound interest                                     */
/* ------------------------------------------------------------------ */

/** A three-way comparison of how money grows. */
export interface InterestComparison {
  simpleInterest: number
  simpleTotal: number
  /** Interest earned by regular contributions under the simple model. */
  contributionInterest: number
  simpleWithContributionsInterest: number
  simpleWithContributionsTotal: number
  compoundInterest: number
  compoundTotal: number
  /** The effective annual rate implied by monthly compounding. */
  compoundEffectiveRatePct: number
  months: number
}

/**
 * Compare simple interest, simple interest with regular contributions and
 * monthly compound interest over the same period.
 *
 * Under the simple model a contribution earns simple interest for the time it
 * is actually invested; under the compound model it is compounded monthly.
 */
export function compareInterestRates(options: {
  principal: number
  annualRatePct: number
  years: number
  monthlyContribution: number
}): InterestComparison {
  const { principal, annualRatePct, years, monthlyContribution } = options
  const annual = annualRatePct / 100
  const months = Math.round(years * 12)

  const simpleInterest = principal * annual * years
  const simpleTotal = principal + simpleInterest

  let contributionInterest = 0
  for (let month = 1; month <= months; month += 1) {
    const yearsHeld = (months - month) / 12
    contributionInterest += monthlyContribution * annual * yearsHeld
  }

  const contributions = monthlyContribution * months
  const simpleWithContributionsInterest = simpleInterest + contributionInterest
  const simpleWithContributionsTotal = principal + contributions + simpleWithContributionsInterest

  const rate = annual / 12
  let balance = principal
  for (let month = 1; month <= months; month += 1) {
    balance = balance * (1 + rate) + monthlyContribution
  }
  const compoundTotal = balance
  const compoundInterest = compoundTotal - principal - contributions
  const compoundEffectiveRatePct = rate === 0 ? 0 : ((1 + rate) ** 12 - 1) * 100

  return {
    simpleInterest,
    simpleTotal,
    contributionInterest,
    simpleWithContributionsInterest,
    simpleWithContributionsTotal,
    compoundInterest,
    compoundTotal,
    compoundEffectiveRatePct,
    months,
  }
}
