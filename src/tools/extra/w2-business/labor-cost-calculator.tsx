import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import { computeLaborCost, formatAmount, formatPercent, toNumber } from './helpers'
import { LiveRegion, NumberField, ResultBlock } from './ui'

/**
 * Turn hours, an hourly rate and an overhead multiplier into a total project
 * cost — and a per-unit cost when a unit count is given.
 */
export default function LaborCostCalculatorTool({ tool }: ToolComponentProps) {
  void tool

  const [hours, setHours] = useState('40')
  const [rate, setRate] = useState('65')
  const [multiplier, setMultiplier] = useState('1.35')
  const [units, setUnits] = useState('0')

  const result = useMemo(
    () =>
      computeLaborCost({
        hours: toNumber(hours, 0),
        rate: toNumber(rate, 0),
        overheadMultiplier: toNumber(multiplier, 1),
        units: toNumber(units, 0),
      }),
    [hours, rate, multiplier, units],
  )

  const reset = () => {
    setHours('40')
    setRate('65')
    setMultiplier('1.35')
    setUnits('0')
  }

  const breakdown = [
    `Direct labour: ${toNumber(hours, 0)} h at ${formatAmount(toNumber(rate, 0))} = ${formatAmount(result.direct)}`,
    `Overhead (${formatPercent(result.overheadPercent)} of direct): ${formatAmount(result.overhead)}`,
    `Total project cost: ${formatAmount(result.total)}`,
    `Loaded hourly rate: ${formatAmount(result.loadedHourlyRate)}`,
    result.perUnit === null
      ? 'Cost per unit: enter a unit count to work it out'
      : `Cost per unit: ${formatAmount(result.perUnit)}`,
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Labour inputs"
      outputTitle="Cost"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              id="biz-labor-hours"
              label="Hours"
              value={hours}
              onChange={setHours}
              min={0}
              step={0.5}
            />
            <NumberField
              id="biz-labor-rate"
              label="Hourly rate"
              value={rate}
              onChange={setRate}
              min={0}
              step={1}
            />
            <NumberField
              id="biz-labor-overhead"
              label="Overhead multiplier"
              value={multiplier}
              onChange={setMultiplier}
              min={0}
              step={0.05}
              hint="1.35 means 35% on top of direct labour."
            />
            <NumberField
              id="biz-labor-units"
              label="Units produced"
              value={units}
              onChange={setUnits}
              min={0}
              step={1}
              hint="Leave at 0 for a project-only cost."
            />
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
            <StatBox label="Direct labour" value={formatAmount(result.direct)} tone="yellow" />
            <StatBox label="Overhead" value={formatAmount(result.overhead)} tone="coral" />
            <StatBox label="Total cost" value={formatAmount(result.total)} tone="mint" />
            <StatBox
              label="Cost per unit"
              value={result.perUnit === null ? '—' : formatAmount(result.perUnit)}
              tone="blue"
              hint={result.perUnit === null ? 'no unit count' : `${toNumber(units, 0)} units`}
            />
          </StatRow>

          <StatRow>
            <StatBox
              label="Loaded hourly rate"
              value={formatAmount(result.loadedHourlyRate)}
              tone="blue"
            />
            <StatBox
              label="Overhead share"
              value={formatPercent(result.overheadPercent)}
              tone="coral"
              hint="of direct labour"
            />
          </StatRow>

          <ResultBlock label="Cost breakdown" tone="mint">
            {breakdown}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={breakdown} label="Copy breakdown" size="sm" />
          </div>
        </LiveRegion>
      }
    />
  )
}
