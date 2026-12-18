import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Steps, fmt, pct, toNum } from './ui'

/**
 * Profit margin calculator.
 *
 * Shows gross and net margins side by side and explains how markup and
 * margin differ — the single most common mix-up in pricing work.
 */
export default function ProfitMarginCalculator({ tool }: ToolComponentProps) {
  const [revenue, setRevenue] = useState('100000')
  const [cogs, setCogs] = useState('40000')
  const [otherCosts, setOtherCosts] = useState('15000')

  const result = useMemo(() => {
    const r = toNum(revenue)
    const c = toNum(cogs)
    const o = otherCosts.trim() === '' ? 0 : toNum(otherCosts)

    if (!Number.isFinite(r)) return { ok: false as const, error: 'Enter a revenue amount.' }
    if (r <= 0) return { ok: false as const, error: 'Revenue must be greater than zero.' }
    if (!Number.isFinite(c)) return { ok: false as const, error: 'Enter a cost of goods sold amount.' }
    if (c < 0) return { ok: false as const, error: 'Cost of goods sold cannot be negative.' }
    if (!Number.isFinite(o)) return { ok: false as const, error: 'Enter a valid number for other costs.' }
    if (o < 0) return { ok: false as const, error: 'Other costs cannot be negative.' }

    const grossProfit = r - c
    const grossMargin = (grossProfit / r) * 100
    const totalCosts = c + o
    const netProfit = r - totalCosts
    const netMargin = (netProfit / r) * 100
    const markupOnCost = totalCosts > 0 ? (netProfit / totalCosts) * 100 : Number.NaN
    // A markup of m on cost is the same as a margin of m/(1+m) on price.
    const marginFromMarkup = Number.isFinite(markupOnCost) ? markupOnCost / (1 + markupOnCost / 100) : Number.NaN

    const steps = [
      `Gross profit = Revenue − Cost of goods sold = ${fmt(r)} − ${fmt(c)} = ${fmt(grossProfit)}`,
      `Gross margin = Gross profit ÷ Revenue × 100 = ${fmt(grossProfit)} ÷ ${fmt(r)} × 100 = ${pct(grossMargin)}`,
      `Total costs = Cost of goods sold + Other costs = ${fmt(c)} + ${fmt(o)} = ${fmt(totalCosts)}`,
      `Net profit = Revenue − Total costs = ${fmt(r)} − ${fmt(totalCosts)} = ${fmt(netProfit)}`,
      `Net margin = Net profit ÷ Revenue × 100 = ${fmt(netProfit)} ÷ ${fmt(r)} × 100 = ${pct(netMargin)}`,
      `Markup on cost = Net profit ÷ Total costs × 100 = ${fmt(netProfit)} ÷ ${fmt(totalCosts)} × 100 = ${pct(markupOnCost)}`,
    ]

    const rows: (string | number)[][] = [
      ['Revenue (sales)', fmt(r), '100.00%'],
      ['Cost of goods sold', fmt(c), pct((c / r) * 100)],
      ['Gross profit', fmt(grossProfit), pct(grossMargin)],
      ['Other operating costs', fmt(o), pct((o / r) * 100)],
      ['Net profit', fmt(netProfit), pct(netMargin)],
    ]

    const summary = [
      `Revenue: ${fmt(r)}`,
      `Cost of goods sold: ${fmt(c)}`,
      `Other costs: ${fmt(o)}`,
      `Gross profit: ${fmt(grossProfit)} (margin ${pct(grossMargin)})`,
      `Net profit: ${fmt(netProfit)} (margin ${pct(netMargin)})`,
      `Markup on cost: ${pct(markupOnCost)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      revenue: r,
      cogs: c,
      other: o,
      grossProfit,
      grossMargin,
      totalCosts,
      netProfit,
      netMargin,
      markupOnCost,
      marginFromMarkup,
      steps,
      rows,
      summary,
    }
  }, [revenue, cogs, otherCosts])

  const reset = () => {
    setRevenue('100000')
    setCogs('40000')
    setOtherCosts('15000')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Figures"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Revenue (total sales)" value={revenue} onChange={setRevenue} type="number" step="any" />
            <Field label="Cost of goods sold" value={cogs} onChange={setCogs} type="number" step="any" />
            <Field
              label="Other operating costs (optional)"
              value={otherCosts}
              onChange={setOtherCosts}
              type="number"
              step="any"
              hint="Rent, salaries, marketing and anything else that is not part of the goods themselves."
            />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Figures"
      outputTitle={tool.name}
      input={
        <>
          <Field label="Revenue (total sales)" value={revenue} onChange={setRevenue} type="number" step="any" />
          <Field
            label="Cost of goods sold"
            value={cogs}
            onChange={setCogs}
            type="number"
            step="any"
            hint="Direct costs of producing the goods you sold."
          />
          <Field
            label="Other operating costs (optional)"
            value={otherCosts}
            onChange={setOtherCosts}
            type="number"
            step="any"
            hint="Rent, salaries, marketing — anything that is not part of the goods themselves."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Gross profit" value={fmt(result.grossProfit)} tone="yellow" />
            <StatBox label="Gross margin" value={pct(result.grossMargin)} tone="blue" />
            <StatBox label="Net profit" value={fmt(result.netProfit)} tone="mint" />
            <StatBox label="Net margin" value={pct(result.netMargin)} tone="coral" />
          </StatRow>

          <DataTable head={['Line', 'Amount', '% of revenue']} rows={result.rows} align={['left', 'right', 'right']} />

          <Note tone="yellow">
            <strong>Margin vs markup.</strong> Margin is a percentage of the <em>selling price</em>; markup is a
            percentage of the <em>cost</em>. A 50% markup on cost (cost 100, price 150) is only a{' '}
            {pct(result.marginFromMarkup)} margin on the price. To convert: margin = markup ÷ (1 + markup).
          </Note>

          <Steps title="How this was calculated" items={result.steps} />

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
