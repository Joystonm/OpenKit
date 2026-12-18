/**
 * Pure calculation helpers for the wave-two finance tools — payment
 * frequencies and investment fees.
 *
 * Framework-free and deterministic so the maths can be unit-tested directly.
 */

import { buildAmortisation, levelPayment } from './calc-core'

/* ------------------------------------------------------------------ */
/* Payment frequency comparison                                         */
/* ------------------------------------------------------------------ */

/** The payment frequencies that are compared. */
export interface PaymentFrequency {
  key: string
  label: string
  /** How many payments a year this frequency means. */
  perYear: number
}

/** The default set of frequencies compared by the tool. */
export const PAYMENT_FREQUENCIES: PaymentFrequency[] = [
  { key: 'weekly', label: 'Weekly', perYear: 52 },
  { key: 'fortnightly', label: 'Fortnightly', perYear: 26 },
  { key: 'monthly', label: 'Monthly', perYear: 12 },
  { key: 'quarterly', label: 'Quarterly', perYear: 4 },
]

/**
 * How a fixed loan behaves when the instalment is paid at a given frequency.
 */
export interface FrequencyResult {
  key: string
  label: string
  perYear: number
  /** The regular instalment that clears the loan inside the term. */
  payment: number
  /** Number of instalments over the term. */
  instalments: number
  totalPaid: number
  totalInterest: number
  /** The instalment used when the total monthly outflow is held constant. */
  instalment: number
  /** Months to clear the loan at that instalment, or null if never. */
  monthsToRepay: number | null
  /** Total interest at that instalment, or null if the loan is never cleared. */
  totalInterestAtInstalment: number | null
  /** Total paid at that instalment, or null if the loan is never cleared. */
  totalPaidAtInstalment: number | null
}

/**
 * Compare the same loan paid weekly, fortnightly, monthly and quarterly.
 *
 * Two views are produced:
 *
 * 1. The instalment needed to clear the loan inside the term, and what that
 *    costs in interest.
 * 2. Holding the monthly outflow constant — the same money leaves the
 *    account each month, just split into smaller instalments — which shows
 *    how much sooner the loan clears and how much interest that saves.
 */
export function comparePaymentFrequencies(options: {
  principal: number
  annualRatePct: number
  years: number
  monthlyOutflow: number
  frequencies?: PaymentFrequency[]
}): FrequencyResult[] {
  const { principal, annualRatePct, years, monthlyOutflow } = options
  const frequencies = options.frequencies ?? PAYMENT_FREQUENCIES
  const results: FrequencyResult[] = []

  for (const frequency of frequencies) {
    const ratePerPeriod = annualRatePct / 100 / frequency.perYear
    const instalments = Math.round(years * frequency.perYear)
    const payment = levelPayment(principal, ratePerPeriod, instalments)

    const schedule = buildAmortisation({
      principal,
      annualRatePct,
      periodsPerYear: frequency.perYear,
      payment,
    })

    const instalment = (monthlyOutflow * 12) / frequency.perYear
    const instalmentSchedule = buildAmortisation({
      principal,
      annualRatePct,
      periodsPerYear: frequency.perYear,
      payment: instalment,
    })
    const monthsToRepay = instalmentSchedule.capped
      ? null
      : (instalmentSchedule.periods * 12) / frequency.perYear

    results.push({
      key: frequency.key,
      label: frequency.label,
      perYear: frequency.perYear,
      payment,
      instalments,
      totalPaid: schedule.totalPaid,
      totalInterest: schedule.totalInterest,
      instalment,
      monthsToRepay,
      totalInterestAtInstalment: instalmentSchedule.capped ? null : instalmentSchedule.totalInterest,
      totalPaidAtInstalment: instalmentSchedule.capped ? null : instalmentSchedule.totalPaid,
    })
  }

  return results
}

/* ------------------------------------------------------------------ */
/* Fee impact                                                           */
/* ------------------------------------------------------------------ */

/** The outcome of a projection with or without a fee. */
export interface FeeProjection {
  finalBalance: number
  totalContributions: number
  totalFees: number
  /** The effective annual rate after the fee. */
  effectiveAnnualRatePct: number
}

/**
 * Project a portfolio that pays a fee on its assets each period.
 *
 * The model is deliberately explicit: the balance grows at the gross rate and
 * the fee is then charged on the balance, so the effective annual rate is
 * `(1 + g/n)·(1 − f/n)^n − 1`.
 */
export function projectWithFee(options: {
  principal: number
  annualReturnPct: number
  annualFeePct: number
  years: number
  compoundsPerYear: number
  annualContribution: number
}): FeeProjection {
  const { principal, annualReturnPct, annualFeePct, years, compoundsPerYear, annualContribution } = options
  const periods = Math.round(years * compoundsPerYear)
  const growth = annualReturnPct / 100 / compoundsPerYear
  const feeRate = annualFeePct / 100 / compoundsPerYear
  const contributionPerPeriod = annualContribution / compoundsPerYear

  let balance = principal
  let totalFees = 0
  let totalContributions = 0

  for (let period = 1; period <= periods; period += 1) {
    balance *= 1 + growth
    const fee = balance * feeRate
    balance -= fee
    totalFees += fee
    balance += contributionPerPeriod
    totalContributions += contributionPerPeriod
  }

  const annualFactor = ((1 + growth) * (1 - feeRate)) ** compoundsPerYear
  const effectiveAnnualRatePct = annualFactor * 100 - 100

  return {
    finalBalance: balance,
    totalContributions,
    totalFees,
    effectiveAnnualRatePct,
  }
}

/**
 * The gross growth rate needed to reach a target balance once fees are
 * charged.
 *
 * Solved by bisection because the projection is a function of the growth
 * rate and fees scale with it. The rate is returned in percentage points
 * (so 9.09 means 9.09% a year). Returns null when the target cannot be
 * reached within the searched range.
 */
export function solveBreakEvenRate(options: {
  principal: number
  annualFeePct: number
  years: number
  compoundsPerYear: number
  annualContribution: number
  target: number
  low?: number
  high?: number
  iterations?: number
}): number | null {
  const {
    principal,
    annualFeePct,
    years,
    compoundsPerYear,
    annualContribution,
    target,
    low = 0,
    high = 500,
    iterations = 200,
  } = options

  const at = (ratePct: number) =>
    projectWithFee({
      principal,
      annualReturnPct: ratePct,
      annualFeePct,
      years,
      compoundsPerYear,
      annualContribution,
    }).finalBalance

  if (at(high) < target) return null
  if (at(low) >= target) return low

  let lowRate = low
  let highRate = high
  for (let step = 0; step < iterations; step += 1) {
    const middle = (lowRate + highRate) / 2
    if (at(middle) < target) lowRate = middle
    else highRate = middle
  }
  return (lowRate + highRate) / 2
}
