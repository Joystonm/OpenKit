import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { addMonths, buildAmortisation, levelPayment, toNumber } from './calc-core'
import { DataTable, Field, Note, Steps, fmt, pct, toCsv } from './ui'

const DEFAULTS = {
  principal: '25000',
  rate: '7.5',
  months: '48',
  extra: '50',
  start: '2026-01-01',
}

/**
 * Loan amortisation schedule.
 *
 * Builds the full payment / principal / interest / balance table for a loan,
 * with the totals and the date the loan is finally cleared.
 */
export default function LoanAmortisationSchedule({ tool }: ToolComponentProps) {
  const [principal, setPrincipal] = useState(DEFAULTS.principal)
  const [rate, setRate] = useState(DEFAULTS.rate)
  const [months, setMonths] = useState(DEFAULTS.months)
  const [extra, setExtra] = useState(DEFAULTS.extra)
  const [start, setStart] = useState(DEFAULTS.start)

  const result = useMemo(() => {
    const principalValue = toNumber(principal)
    const rateValue = toNumber(rate)
    const monthsValue = Math.round(toNumber(months))
    const extraValue = extra.trim() === '' ? 0 : toNumber(extra)

    if (!Number.isFinite(principalValue) || principalValue <= 0) {
      return { ok: false as const, error: 'Enter a loan amount greater than zero.' }
    }
    if (!Number.isFinite(rateValue) || rateValue < 0 || rateValue > 100) {
      return { ok: false as const, error: 'Enter an annual interest rate between 0% and 100%.' }
    }
    if (!Number.isFinite(monthsValue) || monthsValue <= 0 || monthsValue > 600) {
      return { ok: false as const, error: 'Enter a term between 1 and 600 months.' }
    }
    if (!Number.isFinite(extraValue) || extraValue < 0) {
      return { ok: false as const, error: 'The extra payment cannot be negative.' }
    }

    const monthlyRate = rateValue / 100 / 12
    const scheduled = levelPayment(principalValue, monthlyRate, monthsValue)
    const payment = scheduled + extraValue

    const firstMonthInterest = principalValue * monthlyRate
    if (payment <= firstMonthInterest) {
      return {
        ok: false as const,
        error: `A payment of ${fmt(payment)} does not cover the ${fmt(firstMonthInterest)} of interest that accrues in the first month, so the balance would never fall. Increase the payment.`,
      }
    }

    const schedule = buildAmortisation({
      principal: principalValue,
      annualRatePct: rateValue,
      periodsPerYear: 12,
      payment,
      maxPeriods: 600,
    })

    const baseline = buildAmortisation({
      principal: principalValue,
      annualRatePct: rateValue,
      periodsPerYear: 12,
      payment: scheduled,
      maxPeriods: 600,
    })

    const startDate = new Date(`${start}T00:00:00`)
    const validStart = Number.isNaN(startDate.getTime()) ? new Date() : startDate
    const payoffDate = addMonths(validStart, schedule.periods)

    const monthsSaved = baseline.periods - schedule.periods
    const interestSaved = baseline.totalInterest - schedule.totalInterest

    const steps = [
      `Monthly interest rate r = ${pct(rateValue)} ÷ 12 = ${pct(monthlyRate * 100, 4)}`,
      `Level payment M = P·r·(1+r)^n ÷ ((1+r)^n − 1) with P = ${fmt(principalValue)}, r = ${pct(monthlyRate * 100, 4)}, n = ${monthsValue} gives M = ${fmt(scheduled)}`,
      extraValue > 0
        ? `Total monthly payment = ${fmt(scheduled)} + ${fmt(extraValue)} extra = ${fmt(payment)}`
        : `No extra payment, so every instalment is ${fmt(payment)}`,
      `First month's interest = ${fmt(principalValue)} × ${pct(monthlyRate * 100, 4)} = ${fmt(firstMonthInterest)}`,
      `Payments needed = ${schedule.periods} of ${monthsValue} scheduled${monthsSaved > 0 ? ` (${monthsSaved} fewer)` : ''}`,
      `Total interest from the schedule = ${fmt(schedule.totalInterest)}`,
      `Total paid = ${fmt(schedule.totalPaid)} = principal ${fmt(principalValue)} + interest ${fmt(schedule.totalInterest)}`,
    ]

    const summary = [
      `Monthly payment: ${fmt(payment)}`,
      `Total interest: ${fmt(schedule.totalInterest)}`,
      `Total paid: ${fmt(schedule.totalPaid)}`,
      `Number of payments: ${schedule.periods}`,
      `Payoff date: ${payoffDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      principal: principalValue,
      rate: rateValue,
      monthlyRate,
      scheduled,
      payment,
      extra: extraValue,
      schedule,
      payoffDate,
      monthsSaved,
      interestSaved,
      steps,
      summary,
    }
  }, [principal, rate, months, extra, start])

  const reset = () => {
    setPrincipal(DEFAULTS.principal)
    setRate(DEFAULTS.rate)
    setMonths(DEFAULTS.months)
    setExtra(DEFAULTS.extra)
    setStart(DEFAULTS.start)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Loan"
        outputTitle={tool.name}
        input={
          <>
            <p className="hint">Fix the highlighted input and the schedule will be rebuilt straight away.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const payoffLabel = result.payoffDate.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <ToolShell
      inputTitle="Loan"
      outputTitle={tool.name}
      input={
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
            hint="The nominal rate, compounded monthly."
          />
          <Field
            label="Term (months)"
            value={months}
            onChange={setMonths}
            type="number"
            step="1"
            hint="How many monthly payments the loan runs for."
          />
          <Field
            label="Extra payment each month (optional)"
            value={extra}
            onChange={setExtra}
            type="number"
            step="any"
            hint="Anything above the scheduled instalment shortens the loan."
          />
          <Field
            label="Loan start date"
            value={start}
            onChange={setStart}
            type="date"
            hint="Used to work out the payoff date."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Monthly payment" value={fmt(result.payment)} tone="yellow" />
            <StatBox label="Total interest" value={fmt(result.schedule.totalInterest)} tone="coral" />
            <StatBox label="Total paid" value={fmt(result.schedule.totalPaid)} tone="mint" />
            <StatBox label="Payoff date" value={payoffLabel} tone="blue" />
          </StatRow>

          {result.extra > 0 && (
            <Note tone="yellow">
              The extra {fmt(result.extra)} a month takes {result.monthsSaved} payment{result.monthsSaved === 1 ? '' : 's'} off
              the loan and saves about {fmt(result.interestSaved)} in interest.
            </Note>
          )}

          <Steps title="How this was calculated" items={result.steps} />

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Amortisation schedule</h3>
            <DataTable
              head={['Month', 'Payment', 'Interest', 'Principal', 'Balance', 'Interest to date']}
              rows={result.schedule.rows.map((row) => [
                row.period,
                fmt(row.payment),
                fmt(row.interest),
                fmt(row.principal),
                fmt(row.closingBalance),
                fmt(row.cumulativeInterest),
              ])}
              align={['left', 'right', 'right', 'right', 'right', 'right']}
            />
          </div>

          <Note tone="blue">
            Figures are illustrative: they assume the interest rate never changes, no fees or insurance are added, and
            every payment is made on time. The final instalment is slightly smaller because it is trimmed to the exact
            amount still owing.
          </Note>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.summary} label="Copy summary" />
            <DownloadButton
              value={toCsv(
                ['Month', 'Payment', 'Interest', 'Principal', 'Balance', 'Interest to date'],
                result.schedule.rows.map((row) => [
                  row.period,
                  row.payment.toFixed(2),
                  row.interest.toFixed(2),
                  row.principal.toFixed(2),
                  row.closingBalance.toFixed(2),
                  row.cumulativeInterest.toFixed(2),
                ]),
              )}
              filename="loan-amortisation-schedule.csv"
              mime="text/csv;charset=utf-8"
              label="Download schedule"
              size="sm"
            />
          </div>
        </div>
      }
    />
  )
}
