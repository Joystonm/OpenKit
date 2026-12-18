import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import { comparePaymentFrequencies } from './calc-market'
import { DataTable, Field, Note, Steps, fmt, monthsToText, pct } from './ui'

const DEFAULTS = {
  principal: '15000',
  rate: '8.5',
  years: '5',
  outflow: '350',
}

/**
 * Payment frequency comparator.
 *
 * Puts the same loan side by side when it is repaid weekly, fortnightly,
 * monthly and quarterly — both the instalment needed to clear the loan in
 * the term, and what happens when the monthly outflow is held constant and
 * simply split into smaller payments.
 */
export default function PaymentFrequencyComparator({ tool }: ToolComponentProps) {
  const [principal, setPrincipal] = useState(DEFAULTS.principal)
  const [rate, setRate] = useState(DEFAULTS.rate)
  const [years, setYears] = useState(DEFAULTS.years)
  const [outflow, setOutflow] = useState(DEFAULTS.outflow)

  const result = useMemo(() => {
    const principalValue = toNumber(principal)
    const rateValue = toNumber(rate)
    const yearsValue = toNumber(years)
    const outflowValue = toNumber(outflow)

    if (!Number.isFinite(principalValue) || principalValue <= 0) {
      return { ok: false as const, error: 'Enter a loan amount greater than zero.' }
    }
    if (!Number.isFinite(rateValue) || rateValue < 0 || rateValue > 100) {
      return { ok: false as const, error: 'Enter an annual interest rate between 0% and 100%.' }
    }
    if (!Number.isFinite(yearsValue) || yearsValue <= 0 || yearsValue > 50) {
      return { ok: false as const, error: 'Enter a term between 1 and 50 years.' }
    }
    if (!Number.isFinite(outflowValue) || outflowValue <= 0) {
      return { ok: false as const, error: 'Enter the monthly amount you can repay.' }
    }

    const comparison = comparePaymentFrequencies({
      principal: principalValue,
      annualRatePct: rateValue,
      years: yearsValue,
      monthlyOutflow: outflowValue,
    })

    const monthly = comparison.find((entry) => entry.key === 'monthly')
    const fastest = comparison
      .filter((entry) => entry.monthsToRepay !== null)
      .sort((a, b) => (a.monthsToRepay as number) - (b.monthsToRepay as number))[0]

    const steps = [
      `Loan of ${fmt(principalValue)} at ${pct(rateValue)} a year over ${yearsValue} years`,
      `For each frequency the period rate is ${pct(rateValue)} ÷ payments a year, and the level instalment clears the loan in the term`,
      `Weekly payments mean 52 interest charges a year, so the balance falls a little further by the time each payment is made`,
      `Holding the monthly outflow of ${fmt(outflowValue)} constant and splitting it into smaller instalments clears the debt sooner and costs less interest`,
      monthly && monthly.monthsToRepay !== null
        ? `Paid monthly the loan takes ${monthsToText(monthly.monthsToRepay)} and costs ${fmt(monthly.totalInterestAtInstalment as number)} of interest`
        : 'Paid monthly this loan is never repaid with the given outflow',
      fastest && fastest.monthsToRepay !== null
        ? `The quickest option is ${fastest.label.toLowerCase()} at ${monthsToText(fastest.monthsToRepay)}`
        : 'No frequency repays this loan with the given outflow',
    ]

    const summary = [
      ...comparison.map(
        (entry) =>
          `${entry.label}: instalment ${fmt(entry.payment)} in term, ${fmt(entry.totalInterest)} interest | same outflow: ${fmt(entry.instalment)} each, ${entry.monthsToRepay === null ? 'never repaid' : `${entry.monthsToRepay} months`}, ${entry.totalInterestAtInstalment === null ? '—' : fmt(entry.totalInterestAtInstalment)} interest`,
      ),
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      comparison,
      monthly,
      fastest,
      steps,
      summary,
    }
  }, [principal, rate, years, outflow])

  const reset = () => {
    setPrincipal(DEFAULTS.principal)
    setRate(DEFAULTS.rate)
    setYears(DEFAULTS.years)
    setOutflow(DEFAULTS.outflow)
  }

  const inputPanel = (
    <>
      <Field
        label="Loan amount"
        value={principal}
        onChange={setPrincipal}
        type="number"
        step="any"
        hint="The amount borrowed."
      />
      <Field
        label="Annual interest rate (%)"
        value={rate}
        onChange={setRate}
        type="number"
        step="any"
        hint="The rate charged on the balance."
      />
      <Field
        label="Term (years)"
        value={years}
        onChange={setYears}
        type="number"
        step="any"
        hint="How long the loan runs for."
      />
      <Field
        label="Monthly repayment"
        value={outflow}
        onChange={setOutflow}
        type="number"
        step="any"
        hint="The same total each month, however it is split up."
      />
      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Loan"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { comparison, monthly } = result

  return (
    <ToolShell
      inputTitle="Loan"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            {comparison.slice(0, 4).map((entry) => (
              <StatBox
                key={entry.key}
                label={`${entry.label} instalment`}
                value={fmt(entry.payment)}
                tone={entry.key === 'monthly' ? 'yellow' : 'neutral'}
                hint="to clear the loan in the term"
              />
            ))}
          </StatRow>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Repaying the loan over the term</h3>
            <DataTable
              head={['Frequency', 'Instalment', 'Payments', 'Total paid', 'Total interest']}
              rows={comparison.map((entry) => [
                entry.label,
                fmt(entry.payment),
                entry.instalments,
                fmt(entry.totalPaid),
                fmt(entry.totalInterest),
              ])}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Same monthly repayment, split differently</h3>
            <DataTable
              head={['Frequency', 'Each payment', 'Months to clear', 'Time saved', 'Total interest']}
              rows={comparison.map((entry) => {
                const saved =
                  entry.monthsToRepay === null || !monthly || monthly.monthsToRepay === null
                    ? null
                    : monthly.monthsToRepay - entry.monthsToRepay
                return [
                  entry.label,
                  fmt(entry.instalment),
                  entry.monthsToRepay === null ? 'Never repaid' : entry.monthsToRepay,
                  saved === null ? '—' : saved > 0 ? `${saved} mo sooner` : saved < 0 ? `${Math.abs(saved)} mo later` : 'Same',
                  entry.totalInterestAtInstalment === null ? '—' : fmt(entry.totalInterestAtInstalment),
                ]
              })}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <Note tone="yellow">
            Splitting the same monthly amount into more frequent payments means the balance is lower when interest is
            charged, so the loan clears sooner and less interest accrues. The saving is real but modest — it is worth
            checking what your lender charges for weekly or fortnightly payments first, because setup fees can wipe it
            out.
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative: the rate is assumed to stay the same, the periodic rate is the annual rate divided by the
            number of payments, and no fees or early-payment charges are included.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
