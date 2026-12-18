import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { annuityPresentValue, buildAmortisation, levelPayment, toNumber } from './calc-core'
import { DataTable, Field, Note, Steps, fmt, pct } from './ui'

const DEFAULTS = {
  budget: '2000',
  extras: '350',
  baseRate: '5.5',
  stressRate: '8',
  years: '30',
  downPct: '20',
}

/**
 * Mortgage affordability calculator.
 *
 * Works backwards from a monthly housing budget to the biggest loan that
 * budget supports, using a stress-tested interest rate, and shows how the
 * first payment is split between interest and principal.
 */
export default function MortgageAffordabilityCalculator({ tool }: ToolComponentProps) {
  const [budget, setBudget] = useState(DEFAULTS.budget)
  const [extras, setExtras] = useState(DEFAULTS.extras)
  const [baseRate, setBaseRate] = useState(DEFAULTS.baseRate)
  const [stressRate, setStressRate] = useState(DEFAULTS.stressRate)
  const [years, setYears] = useState(DEFAULTS.years)
  const [downPct, setDownPct] = useState(DEFAULTS.downPct)

  const result = useMemo(() => {
    const budgetValue = toNumber(budget)
    const extrasValue = extras.trim() === '' ? 0 : toNumber(extras)
    const baseRateValue = toNumber(baseRate)
    const stressRateValue = toNumber(stressRate)
    const yearsValue = toNumber(years)
    const downPctValue = toNumber(downPct)

    if (!Number.isFinite(budgetValue) || budgetValue <= 0) {
      return { ok: false as const, error: 'Enter a monthly housing budget greater than zero.' }
    }
    if (!Number.isFinite(extrasValue) || extrasValue < 0) {
      return { ok: false as const, error: 'The extra monthly costs cannot be negative.' }
    }
    if (!Number.isFinite(baseRateValue) || baseRateValue < 0 || baseRateValue > 100) {
      return { ok: false as const, error: 'Enter a base interest rate between 0% and 100%.' }
    }
    if (!Number.isFinite(stressRateValue) || stressRateValue < 0 || stressRateValue > 100) {
      return { ok: false as const, error: 'Enter a stress-tested rate between 0% and 100%.' }
    }
    if (!Number.isFinite(yearsValue) || yearsValue <= 0 || yearsValue > 50) {
      return { ok: false as const, error: 'Enter a term between 1 and 50 years.' }
    }
    if (!Number.isFinite(downPctValue) || downPctValue < 0 || downPctValue >= 100) {
      return { ok: false as const, error: 'Enter a down payment between 0% and 100%.' }
    }

    const available = budgetValue - extrasValue
    if (available <= 0) {
      return {
        ok: false as const,
        error: `The extra monthly costs of ${fmt(extrasValue)} already use up the whole ${fmt(budgetValue)} budget, so nothing is left for the loan.`,
      }
    }

    const periods = Math.round(yearsValue * 12)
    const stressMonthly = stressRateValue / 100 / 12
    const baseMonthly = baseRateValue / 100 / 12

    const maxLoan = annuityPresentValue(available, stressMonthly, periods)
    const maxLoanAtBase = annuityPresentValue(available, baseMonthly, periods)
    const payment = levelPayment(maxLoan, stressMonthly, periods)

    const downPayment = (maxLoan * downPctValue) / (100 - downPctValue)
    const propertyPrice = maxLoan + downPayment

    const firstInterest = maxLoan * stressMonthly
    const firstPrincipal = payment - firstInterest

    const schedule = buildAmortisation({
      principal: maxLoan,
      annualRatePct: stressRateValue,
      periodsPerYear: 12,
      payment,
      maxPeriods: 600,
    })

    const yearly: (string | number)[][] = []
    for (let year = 1; year <= Math.min(yearsValue, 30); year += 1) {
      const slice = schedule.rows.slice((year - 1) * 12, year * 12)
      if (slice.length === 0) break
      const interest = slice.reduce((total, row) => total + row.interest, 0)
      const principalPaid = slice.reduce((total, row) => total + row.principal, 0)
      yearly.push([
        year,
        fmt(slice[0].openingBalance),
        fmt(interest),
        fmt(principalPaid),
        fmt(slice[slice.length - 1].closingBalance),
      ])
    }

    const steps = [
      `Money left for the loan each month = ${fmt(budgetValue)} budget − ${fmt(extrasValue)} tax, insurance and fees = ${fmt(available)}`,
      `Stress-tested monthly rate r = ${pct(stressRateValue)} ÷ 12 = ${pct(stressMonthly * 100, 4)} over n = ${periods} payments`,
      `Maximum loan = M·(1 − (1+r)^−n) ÷ r = ${fmt(available)} × (1 − (1 + ${pct(stressMonthly * 100, 4)})^−${periods}) ÷ ${pct(stressMonthly * 100, 4)} = ${fmt(maxLoan)}`,
      `At the base rate of ${pct(baseRateValue)} the same budget would support ${fmt(maxLoanAtBase)}`,
      `Deposit of ${pct(downPctValue)} of the price means the property could be worth ${fmt(propertyPrice)}`,
      `First payment = ${fmt(payment)} = ${fmt(firstInterest)} interest + ${fmt(firstPrincipal)} principal`,
    ]

    const summary = [
      `Maximum loan (stress-tested rate): ${fmt(maxLoan)}`,
      `Maximum property price: ${fmt(propertyPrice)}`,
      `Deposit needed: ${fmt(downPayment)}`,
      `Monthly loan payment: ${fmt(payment)}`,
      `Maximum loan at the base rate: ${fmt(maxLoanAtBase)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      available,
      extras: extrasValue,
      budget: budgetValue,
      baseRate: baseRateValue,
      stressRate: stressRateValue,
      maxLoan,
      maxLoanAtBase,
      downPayment,
      propertyPrice,
      payment,
      firstInterest,
      firstPrincipal,
      totalInterest: schedule.totalInterest,
      totalPaid: schedule.totalPaid,
      yearly,
      steps,
      summary,
    }
  }, [budget, extras, baseRate, stressRate, years, downPct])

  const reset = () => {
    setBudget(DEFAULTS.budget)
    setExtras(DEFAULTS.extras)
    setBaseRate(DEFAULTS.baseRate)
    setStressRate(DEFAULTS.stressRate)
    setYears(DEFAULTS.years)
    setDownPct(DEFAULTS.downPct)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Budget"
        outputTitle={tool.name}
        input={
          <>
            <p className="hint">Fix the highlighted input and the affordability figures will be recalculated.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const extraRoom = result.maxLoanAtBase - result.maxLoan

  return (
    <ToolShell
      inputTitle="Budget"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Monthly housing budget"
            value={budget}
            onChange={setBudget}
            type="number"
            step="any"
            hint="The most you are willing to spend on housing each month."
          />
          <Field
            label="Other monthly housing costs"
            value={extras}
            onChange={setExtras}
            type="number"
            step="any"
            hint="Property tax, insurance, HOA fees — anything that is not the loan itself."
          />
          <Field
            label="Base interest rate (%)"
            value={baseRate}
            onChange={setBaseRate}
            type="number"
            step="any"
            hint="Shown for comparison only."
          />
          <Field
            label="Stress-tested interest rate (%)"
            value={stressRate}
            onChange={setStressRate}
            type="number"
            step="any"
            hint="The rate the loan is sized against, so a rate rise does not break the budget."
          />
          <Field
            label="Term (years)"
            value={years}
            onChange={setYears}
            type="number"
            step="1"
            hint="How long the mortgage runs for."
          />
          <Field
            label="Down payment (% of the price)"
            value={downPct}
            onChange={setDownPct}
            type="number"
            step="any"
            hint="Used to work out the price of the property."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Maximum loan" value={fmt(result.maxLoan)} tone="yellow" />
            <StatBox label="Maximum property price" value={fmt(result.propertyPrice)} tone="mint" />
            <StatBox label="Deposit needed" value={fmt(result.downPayment)} tone="blue" />
            <StatBox label="Monthly loan payment" value={fmt(result.payment)} tone="coral" />
          </StatRow>

          <StatRow>
            <StatBox label="Total interest" value={fmt(result.totalInterest)} tone="coral" />
            <StatBox label="Total paid" value={fmt(result.totalPaid)} tone="mint" />
            <StatBox label="Loan at the base rate" value={fmt(result.maxLoanAtBase)} tone="blue" />
            <StatBox
              label="Cost of the stress test"
              value={fmt(extraRoom)}
              tone="yellow"
              hint="less borrowing than at the base rate"
            />
          </StatRow>

          <Note tone="yellow">
            Sizing the loan against {pct(result.stressRate)} instead of {pct(result.baseRate)} means a rate rise of that
            size would not break your monthly budget. It costs you about {fmt(extraRoom)} of extra borrowing.
          </Note>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">First payment breakdown</h3>
            <DataTable
              head={['Part', 'Amount', 'Share of the payment']}
              rows={[
                ['Interest', fmt(result.firstInterest), pct((result.firstInterest / result.payment) * 100, 1)],
                ['Principal', fmt(result.firstPrincipal), pct((result.firstPrincipal / result.payment) * 100, 1)],
                ['Total payment', fmt(result.payment), '100.0%'],
              ]}
              align={['left', 'right', 'right']}
            />
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Year-by-year on the stress-tested rate</h3>
            <DataTable
              head={['Year', 'Opening balance', 'Interest paid', 'Principal paid', 'Closing balance']}
              rows={result.yearly}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative only. The calculation ignores lenders&rsquo; income checks, fees, insurance and any change in
            rates or your income, so a lender may offer a different figure.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
