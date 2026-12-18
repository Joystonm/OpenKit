import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Select, Steps, fmt, pct, toNum } from './ui'

const FREQUENCIES = [
  { value: '1', label: 'Annually (1× per year)' },
  { value: '2', label: 'Semi-annually (2× per year)' },
  { value: '4', label: 'Quarterly (4× per year)' },
  { value: '12', label: 'Monthly (12× per year)' },
]

/**
 * Investment return calculator.
 *
 * Reports the nominal return and the real return — the return after inflation
 * has been taken out — because those two numbers tell very different stories.
 */
export default function InvestmentReturnCalculator({ tool }: ToolComponentProps) {
  const [initial, setInitial] = useState('10000')
  const [contribution, setContribution] = useState('200')
  const [returnRate, setReturnRate] = useState('7')
  const [years, setYears] = useState('20')
  const [frequency, setFrequency] = useState('12')
  const [inflation, setInflation] = useState('3')

  const result = useMemo(() => {
    const p = toNum(initial)
    const c = toNum(contribution)
    const rate = toNum(returnRate)
    const t = toNum(years)
    const n = Number(frequency)
    const inflationRate = toNum(inflation)

    if (!Number.isFinite(p)) return { ok: false as const, error: 'Enter the initial amount.' }
    if (p < 0) return { ok: false as const, error: 'The initial amount cannot be negative.' }
    if (!Number.isFinite(c)) return { ok: false as const, error: 'Enter the monthly contribution.' }
    if (c < 0) return { ok: false as const, error: 'The contribution cannot be negative.' }
    if (!Number.isFinite(rate)) return { ok: false as const, error: 'Enter an annual return percentage.' }
    if (!Number.isFinite(t)) return { ok: false as const, error: 'Enter the number of years.' }
    if (t <= 0) return { ok: false as const, error: 'The number of years must be greater than zero.' }
    if (t > 100) return { ok: false as const, error: 'Keep the period at 100 years or less.' }
    if (!Number.isFinite(inflationRate)) return { ok: false as const, error: 'Enter an inflation rate.' }
    if (inflationRate <= -100) return { ok: false as const, error: 'The inflation rate must be greater than −100%.' }

    const r = rate / 100
    const i = inflationRate / 100

    const nominalAnnualFactor = Math.pow(1 + r / n, n)
    const realAnnualFactor = nominalAnnualFactor / (1 + i)

    const computeFutureValue = (annualFactor: number) => {
      const monthlyFactor = Math.pow(annualFactor, 1 / 12)
      const periods = 12 * t
      const principalFuture = p * Math.pow(annualFactor, t)
      const contributionFuture =
        c === 0 || monthlyFactor === 1
          ? c * periods
          : (c * (Math.pow(monthlyFactor, periods) - 1)) / (monthlyFactor - 1)
      return { principalFuture, contributionFuture, total: principalFuture + contributionFuture }
    }

    const nominal = computeFutureValue(nominalAnnualFactor)
    const real = computeFutureValue(realAnnualFactor)

    const totalContributed = p + c * 12 * t
    const nominalGain = nominal.total - totalContributed
    const realGain = real.total - totalContributed

    const nominalCagr = (Math.pow(nominal.total / totalContributed, 1 / t) - 1) * 100
    const realCagr = ((1 + nominalCagr / 100) / (1 + i) - 1) * 100
    const realRate = (1 + r) / (1 + i) - 1

    // Year-by-year nominal growth, simulated monthly.
    const monthlyFactor = Math.pow(nominalAnnualFactor, 1 / 12)
    const months = Math.round(t * 12)
    let balance = p
    let monthIndex = 0
    let year = 1
    const rows: (string | number)[][] = []
    while (monthIndex < months) {
      const opening = balance
      let contributed = 0
      for (let step = 0; step < 12 && monthIndex < months; step += 1) {
        monthIndex += 1
        balance *= monthlyFactor
        balance += c
        contributed += c
      }
      const closing = balance
      const partial = monthIndex < year * 12
      rows.push([
        partial ? `${year} (partial)` : String(year),
        fmt(opening),
        fmt(contributed),
        fmt(closing - opening - contributed),
        fmt(closing),
      ])
      year += 1
    }

    const steps = [
      `Nominal annual growth factor = (1 + r/n)^n = (1 + ${pct(rate)}/${n})^${n} = ${nominalAnnualFactor.toFixed(6)}`,
      `Real annual growth factor = Nominal factor ÷ (1 + inflation) = ${nominalAnnualFactor.toFixed(6)} ÷ ${(1 + i).toFixed(4)} = ${realAnnualFactor.toFixed(6)}`,
      `Real annual return = (1 + r) ÷ (1 + i) − 1 = (1 + ${pct(rate)}) ÷ (1 + ${pct(inflationRate)}) − 1 = ${pct(realRate * 100, 4)}`,
      `Nominal future value = ${fmt(nominal.principalFuture)} (lump sum) + ${fmt(nominal.contributionFuture)} (contributions) = ${fmt(nominal.total)}`,
      `Real future value = ${fmt(real.principalFuture)} + ${fmt(real.contributionFuture)} = ${fmt(real.total)} (expressed in today's money)`,
      `Total contributed = ${fmt(p)} + ${fmt(c)} × ${12 * t} = ${fmt(totalContributed)}`,
      `Nominal gain = ${fmt(nominal.total)} − ${fmt(totalContributed)} = ${fmt(nominalGain)}`,
      `Real gain = ${fmt(real.total)} − ${fmt(totalContributed)} = ${fmt(realGain)}`,
    ]

    const summary = [
      `Total contributed: ${fmt(totalContributed)}`,
      `Nominal future value: ${fmt(nominal.total)}`,
      `Real future value (today's money): ${fmt(real.total)}`,
      `Nominal annualised return: ${pct(nominalCagr, 4)}`,
      `Real annualised return: ${pct(realCagr, 4)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      nominalTotal: nominal.total,
      realTotal: real.total,
      totalContributed,
      nominalGain,
      realGain,
      nominalCagr,
      realCagr,
      realRate,
      rows,
      steps,
      summary,
    }
  }, [initial, contribution, returnRate, years, frequency, inflation])

  const reset = () => {
    setInitial('10000')
    setContribution('200')
    setReturnRate('7')
    setYears('20')
    setFrequency('12')
    setInflation('3')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Investment"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Initial amount" value={initial} onChange={setInitial} type="number" step="any" />
            <Field label="Annual return (%)" value={returnRate} onChange={setReturnRate} type="number" step="any" />
            <Field label="Years" value={years} onChange={setYears} type="number" step="1" />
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
          <Field label="Initial amount" value={initial} onChange={setInitial} type="number" step="any" />
          <Field
            label="Monthly contribution"
            value={contribution}
            onChange={setContribution}
            type="number"
            step="any"
            hint="Set to 0 for a lump-sum investment."
          />
          <Field
            label="Annual return (%)"
            value={returnRate}
            onChange={setReturnRate}
            type="number"
            step="any"
            hint="Nominal return before inflation."
          />
          <Field label="Years" value={years} onChange={setYears} type="number" step="1" />
          <Select label="Compounding frequency" value={frequency} onChange={setFrequency} options={FREQUENCIES} />
          <Field
            label="Inflation rate (%)"
            value={inflation}
            onChange={setInflation}
            type="number"
            step="any"
            hint="Used to convert the nominal return into a real return."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Total contributed" value={fmt(result.totalContributed)} />
            <StatBox label="Nominal future value" value={fmt(result.nominalTotal)} tone="yellow" />
            <StatBox label="Real future value" value={fmt(result.realTotal)} tone="mint" hint="in today's money" />
            <StatBox label="Real annualised return" value={pct(result.realCagr, 4)} tone="coral" />
          </StatRow>

          <StatRow>
            <StatBox label="Nominal gain" value={fmt(result.nominalGain)} tone="blue" />
            <StatBox label="Real gain" value={fmt(result.realGain)} hint="after inflation" />
            <StatBox label="Nominal annualised" value={pct(result.nominalCagr, 4)} />
            <StatBox label="Real rate" value={pct(result.realRate * 100, 4)} hint="(1+r)/(1+i) − 1" />
          </StatRow>

          <Note tone="coral">
            Inflation eats {fmt(result.nominalTotal - result.realTotal)} of the {fmt(result.nominalTotal)} nominal pot by the
            end of the period. A {pct(result.nominalCagr, 2)} nominal return becomes {pct(result.realCagr, 2)} once
            inflation is taken out — which is why a real return of zero still feels like losing money.
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <div>
            <h3 className="font-display text-sm font-bold">Nominal growth year by year</h3>
            <DataTable
              head={['Year', 'Opening', 'Contributions', 'Growth', 'Closing']}
              rows={result.rows}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
