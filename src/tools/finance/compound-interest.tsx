import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Select, Steps, fmt, pct, toCsv, toNum } from './ui'

const FREQUENCIES = [
  { value: '1', label: 'Annually (1× per year)' },
  { value: '2', label: 'Semi-annually (2× per year)' },
  { value: '4', label: 'Quarterly (4× per year)' },
  { value: '12', label: 'Monthly (12× per year)' },
  { value: '365', label: 'Daily (365× per year)' },
]

const CONTRIBUTION_FREQUENCIES = [
  { value: '12', label: 'Monthly' },
  { value: '4', label: 'Quarterly' },
  { value: '1', label: 'Annually' },
]

/**
 * Compound interest calculator.
 *
 * Closed form is `P(1 + r/n)^(nt)` plus an ordinary annuity for regular
 * contributions. The year-by-year table is produced by an independent
 * month-by-month simulation so the two can be cross-checked.
 */
export default function CompoundInterestCalculator({ tool }: ToolComponentProps) {
  const [principal, setPrincipal] = useState('10000')
  const [rate, setRate] = useState('7')
  const [frequency, setFrequency] = useState('12')
  const [years, setYears] = useState('10')
  const [contribution, setContribution] = useState('100')
  const [contributionFrequency, setContributionFrequency] = useState('12')
  const [timing, setTiming] = useState('ordinary')

  const result = useMemo(() => {
    const p = toNum(principal)
    const annualRate = toNum(rate)
    const n = Number(frequency)
    const t = toNum(years)
    const c = toNum(contribution)
    const cf = Number(contributionFrequency)
    const due = timing === 'due'

    if (!Number.isFinite(p)) return { ok: false as const, error: 'Enter a starting amount.' }
    if (p < 0) return { ok: false as const, error: 'The starting amount cannot be negative.' }
    if (!Number.isFinite(annualRate)) return { ok: false as const, error: 'Enter an annual interest rate.' }
    if (!Number.isFinite(t)) return { ok: false as const, error: 'Enter a number of years.' }
    if (t <= 0) return { ok: false as const, error: 'The number of years must be greater than zero.' }
    if (t > 100) return { ok: false as const, error: 'Keep the period at 100 years or less.' }
    if (!Number.isFinite(c) || c < 0) return { ok: false as const, error: 'Enter a valid contribution amount.' }

    const r = annualRate / 100
    const periods = n * t
    const growth = Math.pow(1 + r / n, n)

    // Contribution annuity: the rate per contribution period.
    const periodRate = Math.pow(growth, 1 / cf) - 1
    const contributionPeriods = cf * t
    const contributionFutureValue =
      c === 0 ? 0 : periodRate === 0 ? c * contributionPeriods : (c * (Math.pow(1 + periodRate, contributionPeriods) - 1)) / periodRate

    const principalFutureValue = p * Math.pow(growth, t)
    const futureValue = principalFutureValue + (due ? contributionFutureValue * (1 + periodRate) : contributionFutureValue)

    const totalContributed = p + c * contributionPeriods
    const totalInterest = futureValue - totalContributed
    const effectiveAnnualRate = (Math.pow(1 + r / n, n) - 1) * 100

    // Independent month-by-month simulation for the growth table.
    const monthlyFactor = Math.pow(growth, 1 / 12)
    const months = Math.round(t * 12)
    const contributionEvery = 12 / cf
    let balance = p
    const rows: (string | number)[][] = []
    let monthIndex = 0
    let year = 1

    while (monthIndex < months) {
      const opening = balance
      let contributed = 0
      for (let step = 0; step < 12 && monthIndex < months; step += 1) {
        monthIndex += 1
        if (due && (monthIndex - 1) % contributionEvery === 0) {
          balance += c
          contributed += c
        }
        balance *= monthlyFactor
        if (!due && monthIndex % contributionEvery === 0) {
          balance += c
          contributed += c
        }
      }
      const closing = balance
      const interest = closing - opening - contributed
      const partial = monthIndex < year * 12
      rows.push([
        partial ? `${year} (partial)` : String(year),
        fmt(opening),
        fmt(interest),
        fmt(contributed),
        fmt(closing),
      ])
      year += 1
    }

    const steps = [
      `Periodic rate = annual rate ÷ n = ${pct(annualRate)} ÷ ${n} = ${pct((r / n) * 100)}`,
      `Number of compounding periods = n × t = ${n} × ${t} = ${periods}`,
      `Future value of the principal = P(1 + r/n)^(nt) = ${fmt(p)} × (1 + ${round6(r / n)})^${periods} = ${fmt(principalFutureValue)}`,
      c > 0
        ? `Contribution annuity: rate per ${cf === 12 ? 'month' : cf === 4 ? 'quarter' : 'year'} = (1 + r/n)^(n/${cf}) − 1 = ${pct(periodRate * 100, 4)}; periods = ${contributionPeriods}`
        : 'No regular contributions were entered, so the annuity term is zero.',
      c > 0
        ? `Future value of contributions = C × ((1 + i)^k − 1) ÷ i = ${fmt(c)} × ((1 + i)^${contributionPeriods} − 1) ÷ i = ${fmt(due ? contributionFutureValue * (1 + periodRate) : contributionFutureValue)}`
        : 'Future value of contributions = 0',
      `Total future value = ${fmt(principalFutureValue)} + ${fmt(due ? contributionFutureValue * (1 + periodRate) : contributionFutureValue)} = ${fmt(futureValue)}`,
      `Total contributed = ${fmt(p)} + ${fmt(c)} × ${contributionPeriods} = ${fmt(totalContributed)}`,
      `Total interest earned = ${fmt(futureValue)} − ${fmt(totalContributed)} = ${fmt(totalInterest)}`,
    ]

    const summary = [
      `Future value: ${fmt(futureValue)}`,
      `Total contributed: ${fmt(totalContributed)}`,
      `Total interest: ${fmt(totalInterest)}`,
      `Effective annual rate: ${pct(effectiveAnnualRate, 4)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      futureValue,
      totalContributed,
      totalInterest,
      effectiveAnnualRate,
      principalFutureValue,
      contributionFutureValue: due ? contributionFutureValue * (1 + periodRate) : contributionFutureValue,
      rows,
      steps,
      summary,
    }
  }, [principal, rate, frequency, years, contribution, contributionFrequency, timing])

  const reset = () => {
    setPrincipal('10000')
    setRate('7')
    setFrequency('12')
    setYears('10')
    setContribution('100')
    setContributionFrequency('12')
    setTiming('ordinary')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Investment"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Starting amount" value={principal} onChange={setPrincipal} type="number" step="any" />
            <Field label="Annual interest rate (%)" value={rate} onChange={setRate} type="number" step="any" />
            <Field label="Years" value={years} onChange={setYears} type="number" step="0.5" />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Investment"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Starting amount"
            value={principal}
            onChange={setPrincipal}
            type="number"
            step="any"
            hint="The amount you invest today."
          />
          <Field
            label="Annual interest rate (%)"
            value={rate}
            onChange={setRate}
            type="number"
            step="any"
            hint="Nominal annual rate, before compounding is applied."
          />
          <Select
            label="Compounding frequency"
            value={frequency}
            onChange={setFrequency}
            options={FREQUENCIES}
            hint="How often interest is added to the balance."
          />
          <Field label="Number of years" value={years} onChange={setYears} type="number" step="0.5" />
          <Field
            label="Regular contribution"
            value={contribution}
            onChange={setContribution}
            type="number"
            step="any"
            hint="Amount added each contribution period. Set to 0 for a lump sum only."
          />
          <Select
            label="Contribution frequency"
            value={contributionFrequency}
            onChange={setContributionFrequency}
            options={CONTRIBUTION_FREQUENCIES}
          />
          <Select
            label="Contribution timing"
            value={timing}
            onChange={setTiming}
            options={[
              { value: 'ordinary', label: 'End of each period (ordinary annuity)' },
              { value: 'due', label: 'Start of each period (annuity due)' },
            ]}
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Future value" value={fmt(result.futureValue)} tone="mint" />
            <StatBox label="Total contributed" value={fmt(result.totalContributed)} tone="yellow" />
            <StatBox label="Total interest" value={fmt(result.totalInterest)} tone="blue" />
            <StatBox label="Effective annual rate" value={pct(result.effectiveAnnualRate, 4)} tone="coral" />
          </StatRow>

          <Note tone="yellow">
            Compounding is what turns a nominal rate into a higher effective rate: at{' '}
            {pct(result.effectiveAnnualRate, 4)} effective here, a {fmt(result.totalContributed)} investment grows to{' '}
            {fmt(result.futureValue)} over the period. Interest is reinvested automatically.
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <div>
            <h3 className="font-display text-sm font-bold">Year-by-year growth</h3>
            <DataTable
              head={['Year', 'Opening balance', 'Interest earned', 'Contributions', 'Closing balance']}
              rows={result.rows}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.summary} label="Copy summary" />
            <DownloadButton
              value={toCsv(
                ['Year', 'Opening balance', 'Interest earned', 'Contributions', 'Closing balance'],
                result.rows,
              )}
              filename="compound-interest-growth.csv"
              mime="text/csv;charset=utf-8"
              label="Download table"
              size="sm"
            />
          </div>
        </>
      }
    />
  )
}

/** Six-decimal rounding keeps long formula strings readable. */
function round6(value: number): string {
  return Number(value.toFixed(6)).toString()
}
