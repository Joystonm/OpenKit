import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatNumber, parseNumber, roundTo } from './format'
import type { ToolComponentProps } from '@/types/tool'

type Rounding =
  | 'none'
  | 'up'
  | 'down'
  | 'nearest-cent'
  | 'nearest-5c'
  | 'nearest-10c'
  | 'nearest-dollar'

const ROUNDING_LABELS: Record<Rounding, string> = {
  none: 'No rounding',
  up: 'Round up to the nearest cent',
  down: 'Round down to the nearest cent',
  'nearest-cent': 'Nearest cent (half up)',
  'nearest-5c': 'Nearest 5 cents',
  'nearest-10c': 'Nearest 10 cents',
  'nearest-dollar': 'Nearest whole amount',
}

function applyRounding(value: number, mode: Rounding): number {
  switch (mode) {
    case 'none':
      return value
    case 'up':
      // The epsilon keeps values that are already on a cent from being
      // pushed up by floating-point noise (11.56 * 100 is 1155.9999…).
      return Math.ceil(value * 100 - 1e-9) / 100
    case 'down':
      return Math.floor(value * 100 + 1e-9) / 100
    case 'nearest-cent':
      return roundTo(value, 2)
    case 'nearest-5c':
      return Math.round(value * 20) / 20
    case 'nearest-10c':
      return Math.round(value * 10) / 10
    case 'nearest-dollar':
      return Math.round(value)
    default:
      return value
  }
}

/** Tip Calculator — bill, tip percentage, split and rounding in one place. */
export default function TipCalculatorTool(_props: ToolComponentProps) {
  const [bill, setBill] = useState<string>('64.20')
  const [tipPercent, setTipPercent] = useState<string>('18')
  const [people, setPeople] = useState<string>('2')
  const [rounding, setRounding] = useState<Rounding>('nearest-cent')

  const result = useMemo(() => {
    const billAmount = parseNumber(bill)
    if (billAmount === null) return { error: 'Enter a valid bill amount.', data: null }
    if (billAmount < 0) return { error: 'The bill amount cannot be negative.', data: null }

    const tipRate = parseNumber(tipPercent)
    if (tipRate === null) return { error: 'Enter a valid tip percentage.', data: null }

    const peopleCount = parseNumber(people)
    if (peopleCount === null) return { error: 'Enter how many people are sharing.', data: null }
    const count = Math.floor(peopleCount)
    if (count < 1) return { error: 'At least one person has to pay.', data: null }

    const rawTip = (billAmount * tipRate) / 100
    const tip = applyRounding(rawTip, rounding)
    const total = billAmount + tip
    const perPerson = total / count

    return {
      error: null,
      data: {
        tip,
        rawTip,
        total,
        perPerson,
        count,
        tipShare: total > 0 ? (tip / total) * 100 : 0,
        effectivePercent: billAmount > 0 ? (tip / billAmount) * 100 : 0,
      },
    }
  }, [bill, people, rounding, tipPercent])

  return (
    <ToolShell
      inputTitle="Bill"
      outputTitle="Tip"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="tc-bill">
              Bill amount
            </label>
            <input
              id="tc-bill"
              className="input font-mono"
              inputMode="decimal"
              value={bill}
              onChange={(e) => setBill(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="tc-tip">
              Tip percentage
            </label>
            <input
              id="tc-tip"
              className="input font-mono"
              inputMode="decimal"
              value={tipPercent}
              onChange={(e) => setTipPercent(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {[10, 12, 15, 18, 20, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="chip chip-yellow"
                  onClick={() => setTipPercent(String(preset))}
                  aria-label={`Use a ${preset} percent tip`}
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="tc-people">
              Number of people
            </label>
            <input
              id="tc-people"
              className="input font-mono"
              inputMode="numeric"
              value={people}
              onChange={(e) => setPeople(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="tc-rounding">
              Rounding
            </label>
            <select
              id="tc-rounding"
              className="select"
              value={rounding}
              onChange={(e) => setRounding(e.target.value as Rounding)}
            >
              {(Object.keys(ROUNDING_LABELS) as Rounding[]).map((key) => (
                <option key={key} value={key}>
                  {ROUNDING_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setBill('64.20')
              setTipPercent('18')
              setPeople('2')
              setRounding('nearest-cent')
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
              title="Cannot calculate the tip"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setBill('64.20')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Tip amount"
                  tone="yellow"
                  value={`$${formatNumber(result.data.tip)}`}
                  hint={`${formatNumber(result.data.effectivePercent)}% of the bill`}
                />
                <StatBox
                  label="Total"
                  tone="mint"
                  value={`$${formatNumber(result.data.total)}`}
                  hint={`Bill + tip`}
                />
                <StatBox
                  label="Per person"
                  tone="coral"
                  value={`$${formatNumber(result.data.perPerson)}`}
                  hint={`Split ${result.data.count} ways`}
                />
                <StatBox
                  label="Tip share of total"
                  value={`${formatNumber(result.data.tipShare)}%`}
                />
              </StatRow>
              <p className="font-mono text-sm">
                ${formatNumber(result.data.rawTip)} raw tip → ${formatNumber(result.data.tip)}{' '}
                after rounding
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
