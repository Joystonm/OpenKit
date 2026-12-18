import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatGrouped, formatNumber, parseNumber, roundTo } from './format'
import type { ToolComponentProps } from '@/types/tool'

type Frequency = 'monthly' | 'quarterly' | 'weekly' | 'annual'

const PERIODS_PER_YEAR: Record<Frequency, number> = {
  monthly: 12,
  quarterly: 4,
  weekly: 52,
  annual: 1,
}

const FREQUENCY_LABELS: Record<Frequency, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  weekly: 'Weekly',
  annual: 'Annually',
}

interface Row {
  period: number
  payment: number
  interest: number
  principal: number
  extra: number
  balance: number
  cumulativeInterest: number
}

/**
 * Loan Calculator — standard amortisation with an optional extra payment on
 * every repayment.
 */
export default function LoanCalculatorTool(_props: ToolComponentProps) {
  const [principal, setPrincipal] = useState<string>('250000')
  const [annualRate, setAnnualRate] = useState<string>('5.5')
  const [years, setYears] = useState<string>('30')
  const [months, setMonths] = useState<string>('0')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [extra, setExtra] = useState<string>('0')

  const result = useMemo(() => {
    const principalValue = parseNumber(principal)
    if (principalValue === null) return { error: 'Enter a valid loan amount.', data: null }
    if (principalValue <= 0) return { error: 'The loan amount must be greater than zero.', data: null }

    const rate = parseNumber(annualRate)
    if (rate === null) return { error: 'Enter a valid annual interest rate.', data: null }
    if (rate < 0) return { error: 'The interest rate cannot be negative.', data: null }

    const yearsValue = parseNumber(years)
    const monthsValue = parseNumber(months)
    if (yearsValue === null || monthsValue === null) {
      return { error: 'Enter a valid term length.', data: null }
    }
    if (yearsValue < 0 || monthsValue < 0) {
      return { error: 'The term cannot be negative.', data: null }
    }

    const extraValue = parseNumber(extra) ?? 0
    if (extraValue < 0) return { error: 'The extra payment cannot be negative.', data: null }

    const perYear = PERIODS_PER_YEAR[frequency]
    const termYears = yearsValue + monthsValue / 12
    const periods = Math.round(termYears * perYear)
    if (periods < 1) return { error: 'The term must be at least one repayment period.', data: null }

    const periodicRate = rate / 100 / perYear

    // Standard amortisation payment for the base term.
    const payment =
      periodicRate === 0
        ? principalValue / periods
        : (principalValue * periodicRate) / (1 - Math.pow(1 + periodicRate, -periods))

    // Simulate the schedule so extra payments shorten the term correctly.
    const rows: Row[] = []
    let balance = principalValue
    let cumulativeInterest = 0
    let period = 0
    while (balance > 0.005 && period < 10_000) {
      period += 1
      const interest = balance * periodicRate
      let principalPart = payment - interest
      if (principalPart < 0) principalPart = 0
      let extraPart = extraValue
      if (principalPart > balance) {
        // The last payment is smaller than the scheduled one.
        extraPart = 0
        principalPart = balance
      } else if (principalPart + extraPart > balance) {
        extraPart = Math.max(0, balance - principalPart)
      }
      balance -= principalPart + extraPart
      cumulativeInterest += interest
      rows.push({
        period,
        payment: principalPart + interest + extraPart,
        interest,
        principal: principalPart,
        extra: extraPart,
        balance: Math.max(0, balance),
        cumulativeInterest,
      })
      if (period >= periods && extraValue === 0) break
    }

    const totalInterest = cumulativeInterest
    const totalPaid = rows.reduce((sum, row) => sum + row.payment, 0)
    const scheduledPeriods = periods
    const actualPeriods = rows.length

    return {
      error: null,
      data: {
        payment,
        totalInterest,
        totalPaid,
        rows,
        scheduledPeriods,
        actualPeriods,
        periodsSaved: Math.max(0, scheduledPeriods - actualPeriods),
        rate,
        principal: principalValue,
        perYear,
        termYears,
        finalBalance: rows.length ? rows[rows.length - 1].balance : principalValue,
      },
    }
  }, [annualRate, extra, frequency, months, principal, years])

  const money = (value: number) => `$${formatGrouped(value)}`

  return (
    <ToolShell
      inputTitle="Loan"
      outputTitle="Repayment"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="ln-principal">
              Loan amount
            </label>
            <input
              id="ln-principal"
              className="input font-mono"
              inputMode="decimal"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ln-rate">
              Annual interest rate (%)
            </label>
            <input
              id="ln-rate"
              className="input font-mono"
              inputMode="decimal"
              value={annualRate}
              onChange={(e) => setAnnualRate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ln-years">
                Term (years)
              </label>
              <input
                id="ln-years"
                className="input font-mono"
                inputMode="numeric"
                value={years}
                onChange={(e) => setYears(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="ln-months">
                Extra months
              </label>
              <input
                id="ln-months"
                className="input font-mono"
                inputMode="numeric"
                value={months}
                onChange={(e) => setMonths(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ln-frequency">
              Repayment frequency
            </label>
            <select
              id="ln-frequency"
              className="select"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as Frequency)}
            >
              {(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((key) => (
                <option key={key} value={key}>
                  {FREQUENCY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ln-extra">
              Extra payment per repayment
            </label>
            <input
              id="ln-extra"
              className="input font-mono"
              inputMode="decimal"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
            <p className="hint mt-1">
              Applied to the principal after each scheduled repayment.
            </p>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setPrincipal('250000')
              setAnnualRate('5.5')
              setYears('30')
              setMonths('0')
              setFrequency('monthly')
              setExtra('0')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Cannot calculate the loan"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setPrincipal('250000')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Payment per period"
                  tone="yellow"
                  value={money(roundTo(result.data.payment, 2))}
                  hint={FREQUENCY_LABELS[frequency]}
                />
                <StatBox
                  label="Total interest"
                  tone="coral"
                  value={money(roundTo(result.data.totalInterest, 2))}
                  hint={`${formatNumber(
                    (result.data.totalInterest / result.data.principal) * 100,
                  )}% of the principal`}
                />
                <StatBox
                  label="Total repaid"
                  tone="mint"
                  value={money(roundTo(result.data.totalPaid, 2))}
                  hint={`Principal + interest`}
                />
                <StatBox
                  label="Repayments"
                  value={formatGrouped(result.data.actualPeriods)}
                  hint={
                    result.data.periodsSaved > 0
                      ? `${result.data.periodsSaved} fewer with extra payments`
                      : `${result.data.scheduledPeriods} scheduled`
                  }
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Amortisation schedule
                </h3>
                <div className="max-h-[420px] overflow-auto border-2 border-ink">
                  <table className="w-full border-collapse text-xs">
                    <thead className="sticky top-0">
                      <tr>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-left font-display uppercase">
                          #
                        </th>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display uppercase">
                          Payment
                        </th>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display uppercase">
                          Interest
                        </th>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display uppercase">
                          Principal
                        </th>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display uppercase">
                          Balance
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.data.rows.map((row) => (
                        <tr key={row.period}>
                          <td className="border-b border-ink-200 px-2 py-1 font-mono">
                            {row.period}
                          </td>
                          <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                            {formatNumber(roundTo(row.payment, 2))}
                          </td>
                          <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                            {formatNumber(roundTo(row.interest, 2))}
                          </td>
                          <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                            {formatNumber(roundTo(row.principal + row.extra, 2))}
                          </td>
                          <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                            {formatNumber(roundTo(row.balance, 2))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="hint">
                Figures are a mathematical estimate and exclude fees, insurance
                and rate changes. {result.data.actualPeriods} repayment periods
                at {formatNumber(result.data.rate)}% per year.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
