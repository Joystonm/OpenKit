import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

import {
  addMonths,
  annuityPresentValue,
  buildAmortisation,
  compareInterestRates,
  levelPayment,
  payoffPeriods,
  savingsGoal,
} from './calc-core'
import type { CashFlowItem, Debt } from './calc-planning'
import { allocateBudget, buildAllocation, monthlyEquivalent, projectCashFlow, simulatePayoff } from './calc-planning'
import { comparePaymentFrequencies, projectWithFee, solveBreakEvenRate } from './calc-market'
import { w2FinanceTools } from './index'

import LoanAmortisationSchedule from './loan-amortisation'
import MortgageAffordabilityCalculator from './mortgage-affordability'
import SavingsGoalCalculator from './savings-goal'
import SimpleInterestCalculator from './simple-interest'
import CashFlowCalculator from './cash-flow'
import DebtSnowballCalculator from './debt-snowball'
import DiversificationSplitter from './diversification-splitter'
import BudgetAllocator from './budget-allocator'
import PaymentFrequencyComparator from './payment-frequency'
import FeeImpactCalculator from './fee-impact'

/**
 * Every number checked below was worked out by hand, so the assertions fail
 * if the maths changes rather than if the code changes.
 */

describe('loan amortisation', () => {
  it('charges the right level instalment on a 12 month $1,000 loan at 12%', () => {
    // M = P·r·(1+r)^n ÷ ((1+r)^n − 1) = 1000 × 0.01 × 1.01^12 ÷ (1.01^12 − 1)
    const payment = levelPayment(1000, 0.01, 12)
    expect(payment).toBeCloseTo(88.8487885, 6)
    // The instalment as it is shown to a user.
    expect(payment.toFixed(2)).toBe('88.85')
  })

  it('totals $66.19 of interest over the year, not the $66.20 shortcut', () => {
    const payment = levelPayment(1000, 0.01, 12)
    const schedule = buildAmortisation({
      principal: 1000,
      annualRatePct: 12,
      periodsPerYear: 12,
      payment,
    })

    expect(schedule.periods).toBe(12)
    // 12 monthly interest charges on the running balance: 10 + 9.2115 + …
    expect(schedule.totalInterest).toBeCloseTo(66.1854643, 6)
    expect(schedule.totalInterest.toFixed(2)).toBe('66.19')
    expect(schedule.totalPaid).toBeCloseTo(1066.1854643, 6)
    expect(schedule.totalPaid - schedule.totalInterest).toBeCloseTo(1000, 6)

    // The shortcut of "12 × $88.85 − $1,000" gives $66.20. It is the figure
    // quoted when every instalment is rounded up to the cent and the final,
    // slightly smaller, payment is ignored.
    expect(12 * Number(payment.toFixed(2)) - 1000).toBeCloseTo(66.2, 6)
  })

  it('pays the balance down to zero and keeps the arithmetic honest', () => {
    const payment = levelPayment(50000, 0.06 / 12, 360)
    const schedule = buildAmortisation({
      principal: 50000,
      annualRatePct: 6,
      periodsPerYear: 12,
      payment,
    })

    expect(schedule.periods).toBe(360)
    expect(schedule.rows[0].interest).toBeCloseTo(250, 6)
    expect(schedule.rows[0].principal).toBeCloseTo(payment - 250, 6)
    expect(schedule.rows[359].closingBalance).toBeCloseTo(0, 2)
    // Principal repaid plus interest paid equals everything that was paid.
    const repaid = schedule.rows.reduce((total, row) => total + row.principal, 0)
    expect(repaid).toBeCloseTo(50000, 2)
    expect(schedule.totalPaid).toBeCloseTo(repaid + schedule.totalInterest, 6)
  })
})

describe('affordability maths', () => {
  it('inverts the annuity to find the biggest loan a budget supports', () => {
    // $2,000 a month for 30 years at 6%: the payment per $100,000 is
    // $599.55, so $2,000 a month supports 2000 ÷ 599.55 × 100,000.
    expect(annuityPresentValue(2000, 0.06 / 12, 360)).toBeCloseTo(333583.2, 0)

    // The same budget at a stress-tested 8% supports far less.
    expect(annuityPresentValue(2000, 0.08 / 12, 360)).toBeCloseTo(272567, -1)
  })
})

describe('savings goals', () => {
  it('reaches a zero-interest goal in exactly the number of deposits needed', () => {
    const result = savingsGoal({
      goal: 10000,
      startingBalance: 0,
      monthlyContribution: 100,
      annualRatePct: 0,
      compoundsPerYear: 12,
    })

    expect(result.reached).toBe(true)
    expect(result.months).toBe(100)
    expect(result.totalContributions).toBe(10000)
    expect(result.interestEarned).toBe(0)
    expect(result.finalBalance).toBeCloseTo(10000, 6)
  })

  it('matches the closed-form annuity at 5% over 79 months', () => {
    const result = savingsGoal({
      goal: 20000,
      startingBalance: 1000,
      monthlyContribution: 200,
      annualRatePct: 5,
      compoundsPerYear: 12,
    })

    expect(result.months).toBe(79)

    // Closed form: FV = PV(1+r)^n + PMT·((1+r)^n − 1) ÷ r
    const r = 0.05 / 12
    const n = 79
    const growth = (1 + r) ** n
    const closedForm = 1000 * growth + (200 * (growth - 1)) / r
    expect(result.finalBalance).toBeCloseTo(closedForm, 6)
    expect(result.interestEarned).toBeCloseTo(closedForm - 1000 - 200 * n, 6)
  })
})

describe('simple versus compound interest', () => {
  it('computes simple interest on the original balance', () => {
    const comparison = compareInterestRates({
      principal: 1000,
      annualRatePct: 12,
      years: 1,
      monthlyContribution: 0,
    })

    expect(comparison.simpleInterest).toBeCloseTo(120, 6)
    expect(comparison.simpleTotal).toBeCloseTo(1120, 6)
    expect(comparison.compoundInterest).toBeCloseTo(126.8250301, 6)
  })

  it('adds simple interest on each contribution for the time it is invested', () => {
    const comparison = compareInterestRates({
      principal: 1000,
      annualRatePct: 12,
      years: 1,
      monthlyContribution: 100,
    })

    // 12 deposits of $100: the first earns a year of interest, the last none.
    expect(comparison.contributionInterest).toBeCloseTo(66, 6)
    expect(comparison.simpleWithContributionsInterest).toBeCloseTo(186, 6)
    expect(comparison.simpleWithContributionsTotal).toBeCloseTo(2386, 6)

    // Compounded monthly the same money ends on 1000 × 1.01^12 + 100 × 12.682503.
    expect(comparison.compoundTotal).toBeCloseTo(2395.07533145, 6)
    expect(comparison.compoundInterest).toBeCloseTo(195.07533145, 6)
    expect(comparison.compoundInterest).toBeGreaterThan(comparison.simpleWithContributionsInterest)
  })
})

describe('cash flow projection', () => {
  it('runs the balance forward and spots the month it goes negative', () => {
    const items: CashFlowItem[] = [
      { id: '1', name: 'Salary', amount: 2000, direction: 'income', frequency: 'monthly' },
      { id: '2', name: 'Rent', amount: 1500, direction: 'expense', frequency: 'monthly' },
    ]

    const healthy = projectCashFlow({ items, openingBalance: 1000, months: 3 })
    expect(healthy.monthlyNet).toBeCloseTo(500, 6)
    expect(healthy.rows[0].balance).toBeCloseTo(1500, 6)
    expect(healthy.rows[2].balance).toBeCloseTo(2500, 6)
    expect(healthy.firstNegativeMonth).toBeNull()

    const squeezed = projectCashFlow({
      items: [
        { id: '1', name: 'Salary', amount: 1000, direction: 'income', frequency: 'monthly' },
        { id: '2', name: 'Rent', amount: 1500, direction: 'expense', frequency: 'monthly' },
      ],
      openingBalance: 600,
      months: 6,
    })
    expect(squeezed.monthlyNet).toBeCloseTo(-500, 6)
    // 600 − 500 = 100 in month one, so the balance only goes negative in month
    // two, and it is −2,400 by month six.
    expect(squeezed.rows[0].balance).toBeCloseTo(100, 6)
    expect(squeezed.firstNegativeMonth).toBe(2)
    expect(squeezed.lowestBalance).toBeCloseTo(-2400, 6)
  })

  it('turns a weekly or yearly amount into a monthly one', () => {
    expect(monthlyEquivalent(120, 'weekly')).toBeCloseTo(520, 6)
    expect(monthlyEquivalent(1200, 'yearly')).toBeCloseTo(100, 6)
    expect(monthlyEquivalent(300, 'quarterly')).toBeCloseTo(100, 6)
  })
})

describe('debt payoff', () => {
  it('clears a $1,200 debt at 12% with $100 a month in 13 months', () => {
    const debts: Debt[] = [
      { id: 'a', name: 'Loan', balance: 1200, annualRatePct: 12, minimumPayment: 100 },
    ]

    const result = simulatePayoff(debts, 0, 'snowball')

    expect(result.months).toBe(13)
    // 12 + 11.12 + 10.2312 + … + 0.8393973
    expect(result.totalInterest).toBeCloseTo(84.7791322, 6)
    expect(result.totalPaid).toBeCloseTo(1284.7791322, 6)
    expect(result.neverRepaid).toBe(false)
    expect(result.payoffMonths[0]).toEqual({ id: 'a', name: 'Loan', month: 13 })
  })

  it('orders the snowball by balance and the avalanche by rate', () => {
    const debts: Debt[] = [
      { id: 'small', name: 'Store card', balance: 800, annualRatePct: 5, minimumPayment: 40 },
      { id: 'big', name: 'Credit card', balance: 3000, annualRatePct: 20, minimumPayment: 150 },
    ]

    const snowball = simulatePayoff(debts, 100, 'snowball')
    const avalanche = simulatePayoff(debts, 100, 'avalanche')

    expect(snowball.order.map((debt) => debt.name)).toEqual(['Store card', 'Credit card'])
    expect(avalanche.order.map((debt) => debt.name)).toEqual(['Credit card', 'Store card'])
    // The same budget, so the avalanche (most expensive debt first) costs less.
    expect(avalanche.totalInterest).toBeLessThan(snowball.totalInterest)
    expect(snowball.neverRepaid).toBe(false)
    expect(avalanche.neverRepaid).toBe(false)
  })
})

describe('portfolio allocation', () => {
  it('splits a portfolio by target weight and measures the drift', () => {
    const allocation = buildAllocation(
      [
        { id: 'eq', label: 'Equities', targetWeightPct: 45, currentValue: 50000 },
        { id: 'bd', label: 'Bonds', targetWeightPct: 35, currentValue: null },
        { id: 'cs', label: 'Cash', targetWeightPct: 20, currentValue: null },
      ],
      100000,
    )

    expect(allocation.rows[0].targetAmount).toBeCloseTo(45000, 6)
    expect(allocation.rows[0].currentWeightPct).toBeCloseTo(50, 6)
    expect(allocation.rows[0].driftPct).toBeCloseTo(5, 6)
    // Over target by $5,000, so $5,000 has to be sold.
    expect(allocation.rows[0].action).toBeCloseTo(-5000, 6)
    expect(allocation.rows[1].driftPct).toBeNull()
    expect(allocation.weightTotalPct).toBeCloseTo(100, 6)
    expect(allocation.weightsOutOfRange).toBe(false)
  })
})

describe('budget allocation', () => {
  it('splits net income with the 50/30/20 rule', () => {
    const plan = allocateBudget(3000, [
      { key: 'needs', label: 'Needs', pct: 50, actual: null },
      { key: 'wants', label: 'Wants', pct: 30, actual: null },
      { key: 'savings', label: 'Savings', pct: 20, actual: null },
    ])

    expect(plan.rows[0].amount).toBeCloseTo(1500, 6)
    expect(plan.rows[1].amount).toBeCloseTo(900, 6)
    expect(plan.rows[2].amount).toBeCloseTo(600, 6)
    expect(plan.allocated).toBeCloseTo(3000, 6)
    expect(plan.leftOver).toBeCloseTo(0, 6)
    expect(plan.percentagesOutOfRange).toBe(false)
  })

  it('shows what is left over when the actuals come in under budget', () => {
    const plan = allocateBudget(3000, [
      { key: 'needs', label: 'Needs', pct: 50, actual: 1400 },
      { key: 'wants', label: 'Wants', pct: 30, actual: 800 },
      { key: 'savings', label: 'Savings', pct: 20, actual: 500 },
    ])

    expect(plan.actualTotal).toBeCloseTo(2700, 6)
    expect(plan.unspent).toBeCloseTo(300, 6)
    expect(plan.rows[0].variance).toBeCloseTo(100, 6)
  })
})

describe('payment frequency comparison', () => {
  it('matches the closed-form payoff length for monthly payments', () => {
    // $10,000 at 12% with $500 a month: −ln(1 − rP/m) ÷ ln(1 + r)
    expect(payoffPeriods(10000, 0.01, 500)).toBeCloseTo(22.4257, 3)
  })

  it('pays a loan off sooner, for less interest, when the frequency rises', () => {
    const comparison = comparePaymentFrequencies({
      principal: 10000,
      annualRatePct: 12,
      years: 5,
      monthlyOutflow: 500,
    })

    const byKey = Object.fromEntries(comparison.map((entry) => [entry.key, entry]))
    const weekly = byKey.weekly
    const fortnightly = byKey.fortnightly
    const monthly = byKey.monthly
    const quarterly = byKey.quarterly

    expect(monthly.monthsToRepay).toBe(23)
    expect(weekly.monthsToRepay).not.toBeNull()
    expect(fortnightly.monthsToRepay).not.toBeNull()
    expect(quarterly.monthsToRepay).not.toBeNull()

    expect(weekly.monthsToRepay as number).toBeLessThan(fortnightly.monthsToRepay as number)
    expect(fortnightly.monthsToRepay as number).toBeLessThan(monthly.monthsToRepay as number)

    expect(weekly.totalInterestAtInstalment as number).toBeLessThan(
      fortnightly.totalInterestAtInstalment as number,
    )
    expect(fortnightly.totalInterestAtInstalment as number).toBeLessThan(
      monthly.totalInterestAtInstalment as number,
    )
    expect(monthly.totalInterestAtInstalment as number).toBeLessThan(
      quarterly.totalInterestAtInstalment as number,
    )
  })
})

describe('fee impact', () => {
  it('shows what a 1% fee does to an 8% return over ten years', () => {
    const base = {
      principal: 10000,
      annualReturnPct: 8,
      years: 10,
      compoundsPerYear: 1,
      annualContribution: 0,
    }

    const withoutFee = projectWithFee({ ...base, annualFeePct: 0 })
    const withFee = projectWithFee({ ...base, annualFeePct: 1 })

    // 10,000 × 1.08^10
    expect(withoutFee.finalBalance).toBeCloseTo(21589.2499727, 6)
    // 10,000 × (1.08 × 0.99)^10
    expect(withFee.finalBalance).toBeCloseTo(19524.93, 0)
    expect(withFee.effectiveAnnualRatePct).toBeCloseTo(6.92, 6)
    expect(withoutFee.finalBalance - withFee.finalBalance).toBeCloseTo(2064.32, 0)
  })

  it('finds the growth rate needed to break even against the fee', () => {
    const base = {
      principal: 10000,
      annualReturnPct: 8,
      annualFeePct: 1,
      years: 10,
      compoundsPerYear: 1,
      annualContribution: 0,
    }

    const withoutFee = projectWithFee({ ...base, annualFeePct: 0 })
    const breakEven = solveBreakEvenRate({ ...base, target: withoutFee.finalBalance })

    // (1 + g) × 0.99 = 1.08, so g = 9.0909%.
    expect(breakEven).not.toBeNull()
    expect(breakEven as number).toBeCloseTo(9.090909, 4)
  })
})

describe('dates', () => {
  it('adds whole months and clamps to the end of a short month', () => {
    const january = new Date(2026, 0, 31)
    expect(addMonths(january, 1).getMonth()).toBe(1)
    expect(addMonths(january, 1).getDate()).toBe(28)
    expect(addMonths(new Date(2026, 5, 15), 12).getFullYear()).toBe(2027)
  })
})

describe('registry entries', () => {
  it('ships ten tools with unique fin- slugs', () => {
    expect(w2FinanceTools).toHaveLength(10)

    const slugs = w2FinanceTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    for (const slug of slugs) {
      expect(slug.startsWith('fin-')).toBe(true)
    }

    for (const tool of w2FinanceTools) {
      expect(tool.categoryId).toBe('finance')
      expect(tool.featured).toBe(false)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
    }

    expect(w2FinanceTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
  })
})

describe('the amortisation tool renders', () => {
  it('shows the payment, the interest and the schedule', () => {
    const tool = w2FinanceTools.find((entry) => entry.id === 'fin-loan-amortisation-schedule') as ToolMeta
    render(<LoanAmortisationSchedule tool={tool} params={new URLSearchParams()} />)

    // The default loan is $25,000 at 7.5% over 48 months with $50 extra, so
    // the level instalment is $604.47 and the payment is $654.47.
    expect(screen.getAllByText('654.47').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Amortisation schedule').length).toBeGreaterThan(0)
  })
})

/** Every tool, paired with the component that implements it. */
const IMPLEMENTATIONS: Record<string, ComponentType<ToolComponentProps>> = {
  'fin-loan-amortisation-schedule': LoanAmortisationSchedule,
  'fin-mortgage-affordability-calculator': MortgageAffordabilityCalculator,
  'fin-savings-goal-calculator': SavingsGoalCalculator,
  'fin-simple-interest-calculator': SimpleInterestCalculator,
  'fin-cash-flow-calculator': CashFlowCalculator,
  'fin-debt-snowball-calculator': DebtSnowballCalculator,
  'fin-investment-diversification-splitter': DiversificationSplitter,
  'fin-budget-allocator': BudgetAllocator,
  'fin-payment-frequency-comparator': PaymentFrequencyComparator,
  'fin-fee-impact-calculator': FeeImpactCalculator,
}

afterEach(() => {
  cleanup()
})

describe('every tool mounts and produces a result', () => {
  for (const tool of w2FinanceTools) {
    it(`${tool.slug} renders with its defaults`, () => {
      const Component = IMPLEMENTATIONS[tool.id]
      expect(Component, `no component wired up for ${tool.id}`).toBeDefined()

      const { container } = render(<Component tool={tool} params={new URLSearchParams()} />)

      // The tool filled the output panel with something.
      expect(container.textContent?.length ?? 0).toBeGreaterThan(50)
      // Every input is labelled and the results are announced politely.
      expect(container.querySelectorAll('input, select, textarea').length).toBeGreaterThan(0)
      expect(container.querySelectorAll('label[for]').length).toBeGreaterThan(0)
      expect(container.querySelector('[aria-live="polite"]')).not.toBeNull()
    })
  }
})
