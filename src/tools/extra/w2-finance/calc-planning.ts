/**
 * Pure calculation helpers for the wave-two finance tools — cash flow, debt
 * payoff, portfolio allocation and budget allocation.
 *
 * Framework-free and deterministic so the maths can be unit-tested directly.
 */

/* ------------------------------------------------------------------ */
/* Cash flow                                                            */
/* ------------------------------------------------------------------ */

/** How often a cash-flow item repeats. */
export type CashFlowFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly'

/** How many times each frequency occurs in a year. */
export const FREQUENCY_PERIODS_PER_YEAR: Record<CashFlowFrequency, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  yearly: 1,
}

/** A single income or expense line. */
export interface CashFlowItem {
  id: string
  name: string
  amount: number
  direction: 'income' | 'expense'
  frequency: CashFlowFrequency
}

/** One month of the projection. */
export interface CashFlowRow {
  month: number
  income: number
  expenses: number
  net: number
  balance: number
}

/** The whole projection. */
export interface CashFlowProjection {
  rows: CashFlowRow[]
  /** First month in which the balance goes negative, or null. */
  firstNegativeMonth: number | null
  lowestBalance: number
  lowestBalanceMonth: number
  monthlyIncome: number
  monthlyExpenses: number
  monthlyNet: number
  totalIncome: number
  totalExpenses: number
}

/** Convert an amount that repeats at a given frequency into a monthly amount. */
export function monthlyEquivalent(amount: number, frequency: CashFlowFrequency): number {
  const periods = FREQUENCY_PERIODS_PER_YEAR[frequency]
  return (amount * periods) / 12
}

/**
 * Project the running balance month by month from a set of income and
 * expense items.
 */
export function projectCashFlow(options: {
  items: CashFlowItem[]
  openingBalance: number
  months: number
}): CashFlowProjection {
  const { items, openingBalance, months } = options
  const monthlyIncome = items
    .filter((item) => item.direction === 'income')
    .reduce((total, item) => total + monthlyEquivalent(item.amount, item.frequency), 0)
  const monthlyExpenses = items
    .filter((item) => item.direction === 'expense')
    .reduce((total, item) => total + monthlyEquivalent(item.amount, item.frequency), 0)
  const monthlyNet = monthlyIncome - monthlyExpenses

  const rows: CashFlowRow[] = []
  let balance = openingBalance
  let firstNegativeMonth: number | null = null
  let lowestBalance = openingBalance
  let lowestBalanceMonth = 0

  for (let month = 1; month <= months; month += 1) {
    balance += monthlyNet
    if (firstNegativeMonth === null && balance < 0) firstNegativeMonth = month
    if (balance < lowestBalance) {
      lowestBalance = balance
      lowestBalanceMonth = month
    }
    rows.push({
      month,
      income: monthlyIncome,
      expenses: monthlyExpenses,
      net: monthlyNet,
      balance,
    })
  }

  return {
    rows,
    firstNegativeMonth,
    lowestBalance,
    lowestBalanceMonth,
    monthlyIncome,
    monthlyExpenses,
    monthlyNet,
    totalIncome: monthlyIncome * months,
    totalExpenses: monthlyExpenses * months,
  }
}

/* ------------------------------------------------------------------ */
/* Debt payoff                                                          */
/* ------------------------------------------------------------------ */

/** One debt in the payoff list. */
export interface Debt {
  id: string
  name: string
  balance: number
  annualRatePct: number
  minimumPayment: number
}

/** Which strategy the simulator uses to pick the next target debt. */
export type PayoffMethod = 'snowball' | 'avalanche'

/** A debt as it appears in the payoff order. */
export interface OrderedDebt {
  id: string
  name: string
  balance: number
  annualRatePct: number
  minimumPayment: number
}

/** One month of a payoff simulation. */
export interface PayoffMonthRow {
  month: number
  interest: number
  balance: number
  target: string
}

/** The result of running a payoff strategy to completion. */
export interface PayoffSimulation {
  method: PayoffMethod
  order: OrderedDebt[]
  months: number
  totalInterest: number
  totalPaid: number
  /** The month each debt was cleared. */
  payoffMonths: { id: string; name: string; month: number }[]
  rows: PayoffMonthRow[]
  /** True when the payment never covers the interest. */
  neverRepaid: boolean
}

/** Sort debts by the rule the method uses. */
export function orderDebts(debts: Debt[], method: PayoffMethod): OrderedDebt[] {
  const copy = debts.map((debt) => ({ ...debt }))
  if (method === 'snowball') {
    copy.sort((a, b) => a.balance - b.balance || b.annualRatePct - a.annualRatePct)
  } else {
    copy.sort((a, b) => b.annualRatePct - a.annualRatePct || a.balance - b.balance)
  }
  return copy
}

/**
 * Simulate paying off a list of debts.
 *
 * Every debt is charged interest each month and pays its minimum; whatever
 * is left of the monthly budget (including the minimums of debts already
 * cleared) goes to the target debt — the smallest balance for the snowball,
 * the highest rate for the avalanche.
 */
export function simulatePayoff(
  debts: Debt[],
  extraPayment: number,
  method: PayoffMethod,
  maxMonths = 1200,
): PayoffSimulation {
  const order = orderDebts(debts, method)
  const states = order.map((debt) => ({ ...debt, balance: debt.balance }))
  const budget = order.reduce((total, debt) => total + debt.minimumPayment, 0) + Math.max(0, extraPayment)

  const rows: PayoffMonthRow[] = []
  const payoffMonths: { id: string; name: string; month: number }[] = []
  let month = 0
  let totalInterest = 0
  let totalPaid = 0

  while (states.some((state) => state.balance > 0.005) && month < maxMonths) {
    month += 1
    let monthInterest = 0

    for (const state of states) {
      if (state.balance <= 0.005) {
        state.balance = 0
        continue
      }
      const interest = (state.balance * state.annualRatePct) / 100 / 12
      state.balance += interest
      monthInterest += interest
    }

    let paid = 0
    for (const state of states) {
      if (state.balance <= 0.005) continue
      const payment = Math.min(state.minimumPayment, state.balance)
      state.balance -= payment
      paid += payment
    }

    let surplus = budget - paid
    let target = ''
    for (const state of states) {
      if (surplus <= 0) break
      if (state.balance <= 0.005) continue
      const payment = Math.min(surplus, state.balance)
      state.balance -= payment
      surplus -= payment
      paid += payment
      target = state.name
    }

    totalInterest += monthInterest
    totalPaid += paid

    for (const state of states) {
      if (state.balance <= 0.005 && !payoffMonths.some((entry) => entry.id === state.id)) {
        payoffMonths.push({ id: state.id, name: state.name, month })
      }
    }

    rows.push({
      month,
      interest: monthInterest,
      balance: states.reduce((total, state) => total + state.balance, 0),
      target,
    })
  }

  const remaining = states.reduce((total, state) => total + state.balance, 0)

  return {
    method,
    order,
    months: month,
    totalInterest,
    totalPaid,
    payoffMonths,
    rows,
    neverRepaid: remaining > 0.005,
  }
}

/* ------------------------------------------------------------------ */
/* Portfolio allocation                                                 */
/* ------------------------------------------------------------------ */

/** One asset class in the allocation. */
export interface AssetClass {
  id: string
  label: string
  /** Target weight as a percentage of the portfolio. */
  targetWeightPct: number
  /** Current holding, or null when the user has not entered one. */
  currentValue: number | null
}

/** One line of the allocation table. */
export interface AllocationRow {
  id: string
  label: string
  targetWeightPct: number
  targetAmount: number
  currentValue: number | null
  currentWeightPct: number | null
  /** Current weight minus target weight, in percentage points. */
  driftPct: number | null
  /** Amount to buy (positive) or sell (negative) to get back on target. */
  action: number | null
}

/** The whole allocation. */
export interface Allocation {
  rows: AllocationRow[]
  /** Sum of the target weights. */
  weightTotalPct: number
  targetTotal: number
  currentTotal: number
  /** The largest absolute drift, in percentage points. */
  largestDriftPct: number
  /** True when the target weights do not add up to 100%. */
  weightsOutOfRange: boolean
}

/**
 * Turn target weights and current holdings into an allocation table with the
 * drift from target for each asset class.
 */
export function buildAllocation(classes: AssetClass[], portfolioValue: number): Allocation {
  const currentTotal = classes.reduce(
    (total, item) => total + (item.currentValue === null ? 0 : item.currentValue),
    0,
  )

  const rows: AllocationRow[] = classes.map((item) => {
    const targetAmount = (portfolioValue * item.targetWeightPct) / 100
    const hasCurrent = item.currentValue !== null
    const currentWeightPct = hasCurrent && portfolioValue > 0 ? ((item.currentValue as number) / portfolioValue) * 100 : null
    const driftPct = currentWeightPct === null ? null : currentWeightPct - item.targetWeightPct
    const action = hasCurrent ? targetAmount - (item.currentValue as number) : null
    return {
      id: item.id,
      label: item.label,
      targetWeightPct: item.targetWeightPct,
      targetAmount,
      currentValue: item.currentValue,
      currentWeightPct,
      driftPct,
      action,
    }
  })

  const weightTotalPct = classes.reduce((total, item) => total + item.targetWeightPct, 0)
  const drifts = rows
    .map((row) => row.driftPct)
    .filter((value): value is number => value !== null)

  return {
    rows,
    weightTotalPct,
    targetTotal: rows.reduce((total, row) => total + row.targetAmount, 0),
    currentTotal,
    largestDriftPct: drifts.length > 0 ? drifts.reduce((max, value) => Math.max(max, Math.abs(value)), 0) : 0,
    weightsOutOfRange: Math.abs(weightTotalPct - 100) > 0.01,
  }
}

/* ------------------------------------------------------------------ */
/* Budget allocation                                                    */
/* ------------------------------------------------------------------ */

/** One budget bucket. */
export interface BudgetBucket {
  key: string
  label: string
  /** Share of net income, as a percentage. */
  pct: number
  /** What was actually spent, or null when not entered. */
  actual: number | null
}

/** One line of the budget table. */
export interface BudgetRow {
  key: string
  label: string
  pct: number
  amount: number
  actual: number | null
  /** Amount left in the bucket (negative when over budget). */
  variance: number | null
}

/** The whole budget. */
export interface BudgetPlan {
  rows: BudgetRow[]
  /** Sum of the bucket percentages. */
  pctTotal: number
  allocated: number
  /** Income that the buckets do not use up. */
  leftOver: number
  actualTotal: number
  /** Income left after the actual spending. */
  unspent: number
  /** True when the percentages do not add up to 100%. */
  percentagesOutOfRange: boolean
}

/**
 * Split net income across the budget buckets.
 */
export function allocateBudget(netIncome: number, buckets: BudgetBucket[]): BudgetPlan {
  const rows: BudgetRow[] = buckets.map((bucket) => {
    const amount = (netIncome * bucket.pct) / 100
    return {
      key: bucket.key,
      label: bucket.label,
      pct: bucket.pct,
      amount,
      actual: bucket.actual,
      variance: bucket.actual === null ? null : amount - bucket.actual,
    }
  })

  const pctTotal = buckets.reduce((total, bucket) => total + bucket.pct, 0)
  const allocated = rows.reduce((total, row) => total + row.amount, 0)
  const actuals = rows.map((row) => row.actual).filter((value): value is number => value !== null)
  const actualTotal = actuals.reduce((total, value) => total + value, 0)

  return {
    rows,
    pctTotal,
    allocated,
    leftOver: netIncome - allocated,
    actualTotal,
    unspent: netIncome - actualTotal,
    percentagesOutOfRange: Math.abs(pctTotal - 100) > 0.01,
  }
}
