import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Steps, fmt, pct, toNum } from './ui'

/**
 * Inflation calculator.
 *
 * Shows what today's money is worth in the future, what future money is worth
 * in today's money, and the real (inflation-adjusted) rate of return.
 */
export default function InflationCalculator({ tool }: ToolComponentProps) {
  const [amount, setAmount] = useState('1000')
  const [rate, setRate] = useState('3')
  const [years, setYears] = useState('10')
  const [nominalReturn, setNominalReturn] = useState('7')
  const [target, setTarget] = useState('')

  const result = useMemo(() => {
    const a = toNum(amount)
    const i = toNum(rate)
    const t = toNum(years)
    const nominal = nominalReturn.trim() === '' ? Number.NaN : toNum(nominalReturn)

    if (!Number.isFinite(a)) return { ok: false as const, error: 'Enter an amount.' }
    if (a < 0) return { ok: false as const, error: 'The amount cannot be negative.' }
    if (!Number.isFinite(i)) return { ok: false as const, error: 'Enter an inflation rate.' }
    if (i <= -100) return { ok: false as const, error: 'The inflation rate must be greater than −100%.' }
    if (!Number.isFinite(t)) return { ok: false as const, error: 'Enter the number of years.' }
    if (t <= 0) return { ok: false as const, error: 'The number of years must be greater than zero.' }
    if (t > 100) return { ok: false as const, error: 'Keep the period at 100 years or less.' }
    if (!Number.isFinite(nominal) && nominalReturn.trim() !== '') return { ok: false as const, error: 'Enter a valid nominal return.' }

    const inflation = i / 100
    const futureValue = a * Math.pow(1 + inflation, t)
    const todayValue = a / Math.pow(1 + inflation, t)
    const purchasingPowerChange = (todayValue / a - 1) * 100
    const inflationIndex = Math.pow(1 + inflation, t) * 100
    const realRate = Number.isFinite(nominal) ? ((1 + nominal / 100) / (1 + inflation) - 1) * 100 : Number.NaN

    const targetValue = target.trim() === '' ? Number.NaN : toNum(target)
    const requiredRate =
      Number.isFinite(targetValue) && targetValue > 0
        ? (Math.pow(targetValue / a, 1 / t) - 1) * 100
        : Number.NaN

    const rows: (string | number)[][] = [
      ['Amount today', fmt(a), '100.00%'],
      [`Amount in ${fmt(t, 0)} years`, fmt(futureValue), `${fmt(inflationIndex)} index`],
      [`Same amount in today's money`, fmt(todayValue), pct(purchasingPowerChange)],
    ]

    const steps = [
      `Future value = Amount × (1 + inflation)^years = ${fmt(a)} × (1 + ${pct(i)})^${fmt(t, 0)} = ${fmt(futureValue)}`,
      `Amount in today's money = Amount ÷ (1 + inflation)^years = ${fmt(a)} ÷ (1 + ${pct(i)})^${fmt(t, 0)} = ${fmt(todayValue)}`,
      `Change in purchasing power = (Today's value ÷ Original − 1) × 100 = (${fmt(todayValue)} ÷ ${fmt(a)} − 1) × 100 = ${pct(purchasingPowerChange)}`,
      Number.isFinite(nominal)
        ? `Real return = (1 + nominal) ÷ (1 + inflation) − 1 = (1 + ${pct(nominal)}) ÷ (1 + ${pct(i)}) − 1 = ${pct(realRate, 4)}`
        : 'Enter a nominal return above to see the real (inflation-adjusted) return.',
      Number.isFinite(requiredRate)
        ? `Rate needed to reach ${fmt(targetValue)} = (Target ÷ Amount)^(1/years) − 1 = (${fmt(targetValue)} ÷ ${fmt(a)})^(1/${fmt(t, 0)}) − 1 = ${pct(requiredRate, 4)}`
        : 'Enter a target amount below to see the inflation rate needed to reach it.',
    ]

    const summary = [
      `Future value: ${fmt(futureValue)}`,
      `Value in today's money: ${fmt(todayValue)}`,
      `Purchasing power change: ${pct(purchasingPowerChange)}`,
      Number.isFinite(realRate) ? `Real return: ${pct(realRate, 4)}` : 'Real return: —',
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      futureValue,
      todayValue,
      purchasingPowerChange,
      inflationIndex,
      realRate,
      requiredRate,
      rows,
      steps,
      summary,
    }
  }, [amount, rate, years, nominalReturn, target])

  const reset = () => {
    setAmount('1000')
    setRate('3')
    setYears('10')
    setNominalReturn('7')
    setTarget('')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Amount and rate"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Amount" value={amount} onChange={setAmount} type="number" step="any" />
            <Field label="Inflation rate (%)" value={rate} onChange={setRate} type="number" step="any" />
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
      inputTitle="Amount and rate"
      outputTitle={tool.name}
      input={
        <>
          <Field label="Amount" value={amount} onChange={setAmount} type="number" step="any" />
          <Field
            label="Inflation rate (% per year)"
            value={rate}
            onChange={setRate}
            type="number"
            step="any"
          />
          <Field label="Years" value={years} onChange={setYears} type="number" step="1" />
          <Field
            label="Nominal investment return (%) — optional"
            value={nominalReturn}
            onChange={setNominalReturn}
            type="number"
            step="any"
            hint="Used to work out the real, inflation-adjusted return."
          />
          <Field
            label="Target amount in that many years — optional"
            value={target}
            onChange={setTarget}
            type="number"
            step="any"
            hint="Works backwards to the inflation rate you would need."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Future value" value={fmt(result.futureValue)} tone="coral" />
            <StatBox label="Value in today's money" value={fmt(result.todayValue)} tone="mint" />
            <StatBox label="Purchasing power" value={pct(result.purchasingPowerChange)} tone="yellow" />
            <StatBox label="Price index" value={fmt(result.inflationIndex, 1)} hint="today = 100" />
          </StatRow>

          {Number.isFinite(result.realRate) && (
            <StatRow>
              <StatBox label="Real return" value={pct(result.realRate, 4)} tone="blue" hint="after inflation" />
            </StatRow>
          )}

          {Number.isFinite(result.requiredRate) && (
            <StatRow>
              <StatBox
                label="Rate needed for the target"
                value={pct(result.requiredRate, 4)}
                tone="blue"
                hint="per year, compounded"
              />
            </StatRow>
          )}

          <DataTable head={['Item', 'Amount', 'Note']} rows={result.rows} align={['left', 'right', 'right']} />

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Inflation is not an average of annual rates — it compounds. At {pct(Number(rate))} a year, prices are{' '}
            {fmt(result.inflationIndex, 1)}% of today's level after {fmt(Number(years), 0)} years, which is why a
            one-off rise of {pct(Number(rate))} each year does not add up to {pct(Number(rate) * Number(years), 0)}.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
