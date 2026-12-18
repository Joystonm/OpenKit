import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Steps, fmt, pct, toNum } from './ui'

/**
 * ROI calculator.
 *
 * Handles the simple ROI percentage, the total money made, the annualised
 * (CAGR) return over a holding period, and projects a final value when only
 * an expected annual return is known.
 */
export default function RoiCalculator({ tool }: ToolComponentProps) {
  const [initial, setInitial] = useState('10000')
  const [finalValue, setFinalValue] = useState('14500')
  const [extraCosts, setExtraCosts] = useState('500')
  const [years, setYears] = useState('3')
  const [annualReturn, setAnnualReturn] = useState('')

  const result = useMemo(() => {
    const invested = toNum(initial)
    const costs = extraCosts.trim() === '' ? 0 : toNum(extraCosts)
    const period = toNum(years)
    const expected = annualReturn.trim() === '' ? Number.NaN : toNum(annualReturn)

    if (!Number.isFinite(invested)) return { ok: false as const, error: 'Enter the amount you invested.' }
    if (invested < 0) return { ok: false as const, error: 'The initial investment cannot be negative.' }
    if (!Number.isFinite(costs)) return { ok: false as const, error: 'Enter a valid amount for the additional costs.' }
    if (costs < 0) return { ok: false as const, error: 'Additional costs cannot be negative.' }
    if (!Number.isFinite(period)) return { ok: false as const, error: 'Enter the holding period in years.' }
    if (period < 0) return { ok: false as const, error: 'The holding period cannot be negative.' }

    const totalInvested = invested + costs
    const finalRaw = finalValue.trim() === '' ? Number.NaN : toNum(finalValue)

    let exitValue: number
    let projected = false
    if (Number.isFinite(finalRaw)) {
      exitValue = finalRaw
    } else if (Number.isFinite(expected)) {
      exitValue = totalInvested * Math.pow(1 + expected / 100, period)
      projected = true
    } else {
      return { ok: false as const, error: 'Enter either the final value of the investment or an expected annual return.' }
    }

    if (exitValue < 0) {
      return {
        error:
          'A negative final value cannot be annualised (the root of a negative number is not real). Enter zero or a positive final value.',
      }
    }

    const totalReturn = exitValue - totalInvested
    const roiPercent = totalInvested > 0 ? (totalReturn / totalInvested) * 100 : Number.NaN
    const cagr = period > 0 && totalInvested > 0 ? (Math.pow(exitValue / totalInvested, 1 / period) - 1) * 100 : Number.NaN
    const simpleAverage = period > 0 ? roiPercent / period : Number.NaN

    const rows: (string | number)[][] = [
      ['Initial investment', fmt(invested), '—'],
      ['Additional costs', fmt(costs), '—'],
      ['Total invested', fmt(totalInvested), '100.00%'],
      [projected ? 'Projected final value' : 'Final value', fmt(exitValue), pct((exitValue / totalInvested) * 100)],
      ['Total return', fmt(totalReturn), pct(roiPercent)],
    ]

    const steps = [
      `Total invested = ${fmt(invested)} + ${fmt(costs)} = ${fmt(totalInvested)}`,
      projected
        ? `Projected final value = Total invested × (1 + r)^t = ${fmt(totalInvested)} × (1 + ${pct(expected)})^${period} = ${fmt(exitValue)}`
        : `Total return = Final value − Total invested = ${fmt(exitValue)} − ${fmt(totalInvested)} = ${fmt(totalReturn)}`,
      `ROI = Total return ÷ Total invested × 100 = ${fmt(totalReturn)} ÷ ${fmt(totalInvested)} × 100 = ${pct(roiPercent)}`,
      period > 0
        ? `Annualised return (CAGR) = (Final ÷ Invested)^(1/t) − 1 = (${fmt(exitValue)} ÷ ${fmt(totalInvested)})^(1/${period}) − 1 = ${pct(cagr, 4)}`
        : 'Annualised return needs a holding period of at least one year.',
    ]

    const summary = [
      `Total invested: ${fmt(totalInvested)}`,
      `Final value: ${fmt(exitValue)}`,
      `Total return: ${fmt(totalReturn)}`,
      `ROI: ${pct(roiPercent)}`,
      `Annualised ROI (CAGR): ${pct(cagr, 4)}`,
      `Simple average annual return: ${pct(simpleAverage, 4)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      totalInvested,
      exitValue,
      totalReturn,
      roiPercent,
      cagr,
      simpleAverage,
      projected,
      rows,
      steps,
      summary,
    }
  }, [initial, finalValue, extraCosts, years, annualReturn])

  const reset = () => {
    setInitial('10000')
    setFinalValue('14500')
    setExtraCosts('500')
    setYears('3')
    setAnnualReturn('')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Investment"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Initial investment" value={initial} onChange={setInitial} type="number" step="any" />
            <Field label="Final value" value={finalValue} onChange={setFinalValue} type="number" step="any" />
            <Field label="Additional costs" value={extraCosts} onChange={setExtraCosts} type="number" step="any" />
            <Field label="Holding period (years)" value={years} onChange={setYears} type="number" step="0.25" />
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
            label="Initial investment"
            value={initial}
            onChange={setInitial}
            type="number"
            step="any"
            hint="What you paid to buy the investment."
          />
          <Field
            label="Final value"
            value={finalValue}
            onChange={setFinalValue}
            type="number"
            step="any"
            hint="What it is worth now. Leave blank and use the annual return below instead."
          />
          <Field
            label="Additional costs"
            value={extraCosts}
            onChange={setExtraCosts}
            type="number"
            step="any"
            hint="Fees, maintenance, taxes — money spent on top of the purchase price."
          />
          <Field label="Holding period (years)" value={years} onChange={setYears} type="number" step="0.25" />
          <Field
            label="Expected annual return (%) — optional"
            value={annualReturn}
            onChange={setAnnualReturn}
            type="number"
            step="any"
            hint="Used to project a final value when no final value is entered."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Total invested" value={fmt(result.totalInvested)} />
            <StatBox label="Total return" value={fmt(result.totalReturn)} tone="yellow" />
            <StatBox label="ROI" value={pct(result.roiPercent)} tone="mint" />
            <StatBox label="Annualised ROI" value={pct(result.cagr, 4)} tone="blue" hint="compound annual growth rate" />
          </StatRow>

          {result.projected && (
            <Note tone="blue">
              No final value was entered, so the exit value was projected from your expected annual return. Enter a
              final value to measure the return that actually happened.
            </Note>
          )}

          <DataTable head={['Item', 'Amount', 'Return']} rows={result.rows} align={['left', 'right', 'right']} />

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="yellow">
            Simple ROI ignores the length of the holding period, which is why the annualised figure matters when comparing
            a three-month trade with a three-year investment. Simple ROI is the right number for a single trade; CAGR is
            the right number for comparing investments.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
