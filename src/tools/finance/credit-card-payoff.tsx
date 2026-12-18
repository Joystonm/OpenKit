import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Steps, fmt, pct, toCsv, toNum } from './ui'

const MAX_ROWS = 600

interface Amortisation {
  rows: (string | number)[][]
  months: number
  totalInterest: number
  totalPaid: number
}

/** Run the payoff simulation month by month. */
function simulate(balance: number, monthlyRate: number, payment: number): Amortisation {
  const rows: (string | number)[][] = []
  let current = balance
  let totalInterest = 0
  let month = 0

  while (current > 0.005 && month < MAX_ROWS) {
    month += 1
    const start = current
    const interest = start * monthlyRate
    const paid = Math.min(payment, start + interest)
    current = start + interest - paid
    totalInterest += interest
    rows.push([month, fmt(start), fmt(interest), fmt(paid), fmt(Math.max(current, 0))])
  }

  const months = month
  const totalPaid = balance + totalInterest
  return { rows, months, totalInterest, totalPaid }
}

/**
 * Credit card payoff calculator.
 *
 * Uses the standard closed-form payoff length
 * `n = -ln(1 - rP/m) / ln(1 + r)` and then simulates month by month to build
 * the amortisation schedule and the true total interest.
 */
export default function CreditCardPayoffCalculator({ tool }: ToolComponentProps) {
  const [balance, setBalance] = useState('5000')
  const [apr, setApr] = useState('22.9')
  const [payment, setPayment] = useState('150')
  const [extra, setExtra] = useState('50')

  const result = useMemo(() => {
    const p = toNum(balance)
    const aprValue = toNum(apr)
    const basePayment = toNum(payment)
    const extraPayment = extra.trim() === '' ? 0 : toNum(extra)

    if (!Number.isFinite(p)) return { ok: false as const, error: 'Enter the outstanding balance.' }
    if (p <= 0) return { ok: false as const, error: 'Enter a balance greater than zero.' }
    if (!Number.isFinite(aprValue)) return { ok: false as const, error: 'Enter an APR percentage.' }
    if (aprValue < 0 || aprValue > 100) return { ok: false as const, error: 'The APR must be between 0% and 100%.' }
    if (!Number.isFinite(basePayment)) return { ok: false as const, error: 'Enter a monthly payment.' }
    if (basePayment <= 0) return { ok: false as const, error: 'The monthly payment must be greater than zero.' }
    if (!Number.isFinite(extraPayment)) return { ok: false as const, error: 'Enter a valid extra payment.' }
    if (extraPayment < 0) return { ok: false as const, error: 'The extra payment cannot be negative.' }

    const r = aprValue / 100 / 12
    const m = basePayment + extraPayment
    const monthlyInterest = r * p

    let closedFormMonths: number
    if (r === 0) {
      closedFormMonths = p / m
    } else if (m <= monthlyInterest) {
      return {
        error: `Your payment of ${fmt(m)} does not cover the ${fmt(monthlyInterest)} of interest that accrues each month, so the balance never falls. Increase the payment above ${fmt(monthlyInterest)} per month.`,
      }
    } else {
      closedFormMonths = -Math.log(1 - (r * p) / m) / Math.log(1 + r)
    }

    const withExtra = simulate(p, r, m)
    const withoutExtra = simulate(p, r, basePayment)
    const interestSaved = withoutExtra.totalInterest - withExtra.totalInterest
    const monthsSaved = withoutExtra.months - withExtra.months

    const steps = [
      `Monthly interest rate = APR ÷ 12 = ${pct(aprValue)} ÷ 12 = ${pct(r * 100, 6)}`,
      `First month's interest = ${fmt(p)} × ${pct(r * 100, 6)} = ${fmt(monthlyInterest)}`,
      `Total monthly payment = ${fmt(basePayment)} + ${fmt(extraPayment)} = ${fmt(m)}`,
      r === 0
        ? `With no interest, months to payoff = Balance ÷ Payment = ${fmt(p)} ÷ ${fmt(m)} = ${fmt(closedFormMonths, 2)}`
        : `Months to payoff = −ln(1 − rP/m) ÷ ln(1 + r) = −ln(1 − (${pct(r * 100, 6)} × ${fmt(p)}) ÷ ${fmt(m)}) ÷ ln(1 + ${pct(r * 100, 6)}) = ${fmt(closedFormMonths, 2)} months`,
      `Rounded up to a whole number of payments: ${fmt(Math.ceil(closedFormMonths), 0)} months`,
      `Total interest from the month-by-month schedule = ${fmt(withExtra.totalInterest)}`,
    ]

    const summary = [
      `Months to payoff: ${fmt(withExtra.months, 0)}`,
      `Total interest: ${fmt(withExtra.totalInterest)}`,
      `Total paid: ${fmt(withExtra.totalPaid)}`,
      `Interest saved by the extra payment: ${fmt(interestSaved)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      monthlyRate: r,
      payment: m,
      extraPayment,
      monthlyInterest,
      closedFormMonths,
      withExtra,
      withoutExtra,
      interestSaved,
      monthsSaved,
      steps,
      summary,
    }
  }, [balance, apr, payment, extra])

  const reset = () => {
    setBalance('5000')
    setApr('22.9')
    setPayment('150')
    setExtra('50')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Card"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Balance" value={balance} onChange={setBalance} type="number" step="any" />
            <Field label="APR (%)" value={apr} onChange={setApr} type="number" step="any" />
            <Field label="Monthly payment" value={payment} onChange={setPayment} type="number" step="any" />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Card"
      outputTitle={tool.name}
      input={
        <>
          <Field label="Outstanding balance" value={balance} onChange={setBalance} type="number" step="any" />
          <Field
            label="APR (%)"
            value={apr}
            onChange={setApr}
            type="number"
            step="any"
            hint="Annual percentage rate, including most fees."
          />
          <Field
            label="Monthly payment"
            value={payment}
            onChange={setPayment}
            type="number"
            step="any"
            hint="The minimum payment, or whatever you actually pay."
          />
          <Field
            label="Extra payment each month (optional)"
            value={extra}
            onChange={setExtra}
            type="number"
            step="any"
            hint="Anything above the minimum. This is what shortens the payoff."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Months to payoff" value={fmt(result.withExtra.months, 0)} tone="yellow" />
            <StatBox label="Total interest" value={fmt(result.withExtra.totalInterest)} tone="coral" />
            <StatBox label="Total paid" value={fmt(result.withExtra.totalPaid)} tone="mint" />
            <StatBox
              label="Interest saved"
              value={fmt(result.interestSaved)}
              tone="blue"
              hint={`${fmt(result.monthsSaved, 0)} months sooner`}
            />
          </StatRow>

          <Note tone="yellow">
            The extra {fmt(result.extraPayment)} per month is the single biggest lever here: it removes{' '}
            {fmt(result.interestSaved)} of interest and pays the card off {fmt(result.monthsSaved, 0)} months earlier.
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <div>
            <h3 className="font-display text-sm font-bold">Amortisation schedule</h3>
            <DataTable
              head={['Month', 'Start balance', 'Interest', 'Payment', 'End balance']}
              rows={result.withExtra.rows}
              align={['left', 'right', 'right', 'right', 'right']}
            />
            {result.withExtra.rows.length >= MAX_ROWS && (
              <p className="hint mt-1">
                The schedule is capped at {MAX_ROWS} rows. A longer payoff is unusual — consider a larger payment.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.summary} label="Copy summary" />
            <DownloadButton
              value={toCsv(['Month', 'Start balance', 'Interest', 'Payment', 'End balance'], result.withExtra.rows)}
              filename="credit-card-payoff-schedule.csv"
              mime="text/csv;charset=utf-8"
              label="Download schedule"
              size="sm"
            />
          </div>
        </>
      }
    />
  )
}
