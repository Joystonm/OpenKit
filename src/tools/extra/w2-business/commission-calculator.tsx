import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import {
  computeCommission,
  formatAmount,
  formatPercent,
  toNumber,
  type CommissionTier,
} from './helpers'
import { LiveRegion, NumberField, ResultBlock } from './ui'

interface TierDraft {
  id: string
  threshold: string
  rate: string
}

const DEFAULT_TIERS: TierDraft[] = [
  { id: 't1', threshold: '10000', rate: '8' },
  { id: 't2', threshold: '25000', rate: '12' },
]

let nextId = 0
function freshId(): string {
  nextId += 1
  return `t${nextId}`
}

/**
 * Work out commission from a base rate, tiered accelerator breakpoints, a
 * sales target and the actual sales achieved.
 */
export default function CommissionCalculatorTool({ tool }: ToolComponentProps) {
  void tool

  const [sales, setSales] = useState('40000')
  const [baseRate, setBaseRate] = useState('5')
  const [target, setTarget] = useState('30000')
  const [bonusRate, setBonusRate] = useState('10')
  const [tiers, setTiers] = useState<TierDraft[]>(DEFAULT_TIERS)

  const parsedTiers: CommissionTier[] = useMemo(
    () =>
      tiers.map((tier) => ({
        threshold: toNumber(tier.threshold, 0),
        rate: toNumber(tier.rate, 0),
      })),
    [tiers],
  )

  const result = useMemo(
    () =>
      computeCommission({
        sales: toNumber(sales, 0),
        baseRate: toNumber(baseRate, 0),
        tiers: parsedTiers,
        target: toNumber(target, 0),
        targetBonusRate: toNumber(bonusRate, 0),
      }),
    [sales, baseRate, parsedTiers, target, bonusRate],
  )

  const update = (id: string, key: keyof TierDraft, value: string) => {
    setTiers((current) =>
      current.map((tier) => (tier.id === id ? { ...tier, [key]: value } : tier)),
    )
  }

  const addTier = () => {
    setTiers((current) => [...current, { id: freshId(), threshold: '0', rate: '0' }])
  }

  const removeTier = (id: string) => {
    setTiers((current) => (current.length <= 1 ? current : current.filter((tier) => tier.id !== id)))
  }

  const reset = () => {
    setSales('40000')
    setBaseRate('5')
    setTarget('30000')
    setBonusRate('10')
    setTiers(DEFAULT_TIERS)
  }

  const breakdown = [
    `Base commission (${formatPercent(toNumber(baseRate, 0))} of ${formatAmount(toNumber(sales, 0))}): ${formatAmount(result.base)}`,
    ...result.lines.map(
      (line) =>
        `${line.label} — ${formatAmount(line.amount)} at ${formatPercent(line.rate)} = ${formatAmount(line.commission)}`,
    ),
    `Target bonus: ${result.bonusEarned ? formatAmount(result.bonus) : 'not earned'}`,
    `Total commission: ${formatAmount(result.total)}`,
    `Effective rate on sales: ${formatPercent(result.effectiveRate)}`,
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Commission plan"
      outputTitle="Payout breakdown"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              id="biz-comm-sales"
              label="Actual sales"
              value={sales}
              onChange={setSales}
              min={0}
              step={500}
            />
            <NumberField
              id="biz-comm-base"
              label="Base commission rate (%)"
              value={baseRate}
              onChange={setBaseRate}
              min={0}
              step={0.5}
              hint="Paid on every dollar of sales."
            />
            <NumberField
              id="biz-comm-target"
              label="Sales target"
              value={target}
              onChange={setTarget}
              min={0}
              step={500}
            />
            <NumberField
              id="biz-comm-bonus"
              label="Target bonus (% of target)"
              value={bonusRate}
              onChange={setBonusRate}
              min={0}
              step={1}
              hint="Paid once the target is met."
            />
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">
              Accelerator tiers
            </div>
            <p className="hint mt-1">
              Each tier pays its rate on the sales above its threshold, up to the next threshold.
            </p>
            <div className="mt-3 flex flex-col gap-3">
              {tiers.map((tier, index) => (
                <div key={tier.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[130px] flex-1">
                    <NumberField
                      id={`biz-comm-tier-threshold-${tier.id}`}
                      label={`Tier ${index + 1} threshold`}
                      value={tier.threshold}
                      onChange={(value) => update(tier.id, 'threshold', value)}
                      min={0}
                      step={500}
                    />
                  </div>
                  <div className="min-w-[110px] flex-1">
                    <NumberField
                      id={`biz-comm-tier-rate-${tier.id}`}
                      label={`Tier ${index + 1} rate (%)`}
                      value={tier.rate}
                      onChange={(value) => update(tier.id, 'rate', value)}
                      min={0}
                      step={0.5}
                    />
                  </div>
                  <IconButton
                    label={`Remove tier ${index + 1}`}
                    variant="danger"
                    onClick={() => removeTier(tier.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={addTier}
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                Add tier
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={reset}
              icon={<RotateCcw className="h-4 w-4" aria-hidden />}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Total commission" value={formatAmount(result.total)} tone="mint" />
            <StatBox label="Base" value={formatAmount(result.base)} tone="yellow" />
            <StatBox
              label="Tier commission"
              value={formatAmount(result.tierCommission)}
              tone="blue"
            />
            <StatBox
              label="Target bonus"
              value={formatAmount(result.bonus)}
              tone={result.bonusEarned ? 'mint' : 'coral'}
              hint={result.bonusEarned ? 'target met' : 'target not met'}
            />
          </StatRow>

          <StatRow>
            <StatBox
              label="Effective rate"
              value={formatPercent(result.effectiveRate)}
              tone="coral"
              hint="on actual sales"
            />
            <StatBox
              label="Target attainment"
              value={formatPercent(result.attainment * 100)}
              tone="blue"
              hint={`target ${formatAmount(toNumber(target, 0))}`}
            />
          </StatRow>

          <ResultBlock label="Payout breakdown" tone="mint">
            {breakdown}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={breakdown} label="Copy breakdown" size="sm" />
          </div>

          <p className="hint">
            Tiers are marginal: each rate applies only to the sales above its threshold, so the
            rates stack rather than replacing one another.
          </p>
        </LiveRegion>
      }
    />
  )
}
