import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, Note, Steps, fmt, pct, toNum } from './ui'

/**
 * Break-even calculator.
 *
 * Works in units and in money, and adds the target-profit variant so a
 * business can ask "how many units do I need to sell to make X?".
 */
export default function BreakEvenCalculator({ tool }: ToolComponentProps) {
  const [fixedCosts, setFixedCosts] = useState('12000')
  const [variableCost, setVariableCost] = useState('18')
  const [price, setPrice] = useState('30')
  const [targetProfit, setTargetProfit] = useState('6000')

  const result = useMemo(() => {
    const fixed = toNum(fixedCosts)
    const variable = toNum(variableCost)
    const selling = toNum(price)
    const target = targetProfit.trim() === '' ? 0 : toNum(targetProfit)

    if (!Number.isFinite(fixed)) return { ok: false as const, error: 'Enter your fixed costs.' }
    if (fixed < 0) return { ok: false as const, error: 'Fixed costs cannot be negative.' }
    if (!Number.isFinite(variable)) return { ok: false as const, error: 'Enter the variable cost per unit.' }
    if (variable < 0) return { ok: false as const, error: 'The variable cost per unit cannot be negative.' }
    if (!Number.isFinite(selling)) return { ok: false as const, error: 'Enter the selling price per unit.' }
    if (selling <= 0) return { ok: false as const, error: 'The selling price must be greater than zero.' }
    if (!Number.isFinite(target)) return { ok: false as const, error: 'Enter a valid target profit.' }
    if (target < 0) return { ok: false as const, error: 'The target profit cannot be negative.' }

    const contribution = selling - variable
    if (contribution <= 0) {
      return {
        error:
          'The selling price must be greater than the variable cost per unit. With no contribution margin the business never breaks even.',
      }
    }

    const contributionRatio = contribution / selling
    const breakEvenUnitsExact = fixed / contribution
    const breakEvenUnits = Math.ceil(breakEvenUnitsExact)
    const breakEvenRevenue = fixed / contributionRatio
    const targetUnitsExact = (fixed + target) / contribution
    const targetUnits = Math.ceil(targetUnitsExact)
    const targetRevenue = (fixed + target) / contributionRatio

    const rows: (string | number)[][] = [
      ['Fixed costs', fmt(fixed), '—'],
      ['Variable cost per unit', fmt(variable), pct((variable / selling) * 100)],
      ['Selling price per unit', fmt(selling), '100.00%'],
      ['Contribution per unit', fmt(contribution), pct(contributionRatio * 100)],
      ['Break-even point (units)', `${fmt(breakEvenUnitsExact, 2)} → ${fmt(breakEvenUnits, 0)} units`, '—'],
      ['Break-even revenue', fmt(breakEvenRevenue), '—'],
      [
        `Target of ${fmt(target)}`,
        `${fmt(targetUnitsExact, 2)} → ${fmt(targetUnits, 0)} units`,
        fmt(targetRevenue),
      ],
    ]

    const steps = [
      `Contribution margin per unit = Selling price − Variable cost = ${fmt(selling)} − ${fmt(variable)} = ${fmt(contribution)}`,
      `Contribution margin ratio = Contribution ÷ Selling price = ${fmt(contribution)} ÷ ${fmt(selling)} = ${pct(contributionRatio * 100)}`,
      `Break-even units = Fixed costs ÷ Contribution per unit = ${fmt(fixed)} ÷ ${fmt(contribution)} = ${fmt(breakEvenUnitsExact, 2)} → ${fmt(breakEvenUnits, 0)} units (rounded up)`,
      `Break-even revenue = Fixed costs ÷ Contribution margin ratio = ${fmt(fixed)} ÷ ${pct(contributionRatio * 100)} = ${fmt(breakEvenRevenue)}`,
      `Units for the target profit = (Fixed costs + Target profit) ÷ Contribution per unit = (${fmt(fixed)} + ${fmt(target)}) ÷ ${fmt(contribution)} = ${fmt(targetUnitsExact, 2)} → ${fmt(targetUnits, 0)} units`,
      `Revenue for the target profit = (Fixed costs + Target profit) ÷ Contribution margin ratio = ${fmt(targetRevenue)}`,
    ]

    const summary = [
      `Contribution margin per unit: ${fmt(contribution)} (${pct(contributionRatio * 100)})`,
      `Break-even point: ${fmt(breakEvenUnits, 0)} units`,
      `Break-even revenue: ${fmt(breakEvenRevenue)}`,
      `Units for a profit of ${fmt(target)}: ${fmt(targetUnits, 0)}`,
      `Revenue for a profit of ${fmt(target)}: ${fmt(targetRevenue)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      contribution,
      contributionRatio,
      breakEvenUnits,
      breakEvenRevenue,
      targetUnits,
      targetRevenue,
      target,
      rows,
      steps,
      summary,
    }
  }, [fixedCosts, variableCost, price, targetProfit])

  const reset = () => {
    setFixedCosts('12000')
    setVariableCost('18')
    setPrice('30')
    setTargetProfit('6000')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Costs and price"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Fixed costs" value={fixedCosts} onChange={setFixedCosts} type="number" step="any" />
            <Field label="Variable cost per unit" value={variableCost} onChange={setVariableCost} type="number" step="any" />
            <Field label="Selling price per unit" value={price} onChange={setPrice} type="number" step="any" />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Costs and price"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Fixed costs"
            value={fixedCosts}
            onChange={setFixedCosts}
            type="number"
            step="any"
            hint="Costs you pay whatever you sell — rent, salaries, insurance, software."
          />
          <Field
            label="Variable cost per unit"
            value={variableCost}
            onChange={setVariableCost}
            type="number"
            step="any"
            hint="Costs that rise with each unit you sell — materials, packaging, per-order fees."
          />
          <Field
            label="Selling price per unit"
            value={price}
            onChange={setPrice}
            type="number"
            step="any"
          />
          <Field
            label="Target profit (optional)"
            value={targetProfit}
            onChange={setTargetProfit}
            type="number"
            step="any"
            hint="Leave blank to calculate the plain break-even point only."
          />
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Break-even units" value={fmt(result.breakEvenUnits, 0)} tone="yellow" />
            <StatBox label="Break-even revenue" value={fmt(result.breakEvenRevenue)} tone="mint" />
            <StatBox label="Contribution per unit" value={fmt(result.contribution)} tone="blue" />
            <StatBox label="Contribution margin" value={pct(result.contributionRatio * 100)} tone="coral" />
          </StatRow>

          <StatRow>
            <StatBox
              label={`Units for ${fmt(result.target)} profit`}
              value={fmt(result.targetUnits, 0)}
              hint={`Revenue ${fmt(result.targetRevenue)}`}
            />
          </StatRow>

          <DataTable head={['Item', 'Value', 'Note']} rows={result.rows} align={['left', 'right', 'right']} />

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="yellow">
            Units are rounded up, because you cannot sell a fraction of a product. If your fixed costs change every month,
            recalculate for each period rather than for the whole year.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
