import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import type { AssetClass } from './calc-planning'
import { buildAllocation } from './calc-planning'
import { DataTable, Field, InlineField, Meter, Note, Select, Steps, fmt, pct } from './ui'

interface EditableClass {
  id: string
  label: string
  weight: string
  current: string
}

const LABELS = ['Equities', 'Bonds', 'Cash', 'Property', 'Commodities', 'Alternatives']

/**
 * Illustrative risk profiles. These are conventional starting points, not
 * advice — every one of them is editable in custom mode.
 */
const PRESETS: Record<string, { label: string; weights: number[] }> = {
  conservative: { label: 'Conservative', weights: [20, 50, 15, 10, 5, 0] },
  balanced: { label: 'Balanced', weights: [45, 35, 5, 10, 5, 0] },
  growth: { label: 'Growth', weights: [70, 15, 0, 10, 5, 0] },
  speculative: { label: 'Speculative', weights: [85, 5, 0, 5, 5, 0] },
}

const DEFAULT_CLASSES: EditableClass[] = LABELS.map((label, index) => ({
  id: `ac-${index}`,
  label,
  weight: String(PRESETS.balanced.weights[index]),
  current: '',
}))

const DEFAULTS = { value: '100000', mode: 'balanced' }

/**
 * Investment diversification splitter.
 *
 * Splits a portfolio across asset classes using a risk profile or custom
 * target weights, and shows how far each holding has drifted from target.
 */
export default function DiversificationSplitter({ tool }: ToolComponentProps) {
  const [portfolioValue, setPortfolioValue] = useState(DEFAULTS.value)
  const [mode, setMode] = useState(DEFAULTS.mode)
  const [classes, setClasses] = useState<EditableClass[]>(DEFAULT_CLASSES)

  const result = useMemo(() => {
    const value = toNumber(portfolioValue)
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false as const, error: 'Enter a portfolio value greater than zero.' }
    }

    const parsed: AssetClass[] = []
    for (const item of classes) {
      const weight = toNumber(item.weight)
      if (!Number.isFinite(weight) || weight < 0 || weight > 100) {
        return { ok: false as const, error: `Enter a target weight between 0% and 100% for "${item.label}".` }
      }
      const currentText = item.current.trim()
      let current: number | null = null
      if (currentText !== '') {
        const parsedCurrent = toNumber(currentText)
        if (!Number.isFinite(parsedCurrent) || parsedCurrent < 0) {
          return { ok: false as const, error: `Enter a valid holding value for "${item.label}".` }
        }
        current = parsedCurrent
      }
      parsed.push({ id: item.id, label: item.label, targetWeightPct: weight, currentValue: current })
    }

    const allocation = buildAllocation(parsed, value)

    const steps = [
      `Portfolio value = ${fmt(value)}`,
      `Target weights: ${parsed.map((item) => `${item.label} ${pct(item.targetWeightPct, 0)}`).join(', ')} (total ${pct(allocation.weightTotalPct, 0)})`,
      `Target amount for each class = ${fmt(value)} × target weight`,
      allocation.currentTotal > 0
        ? `Holdings entered add up to ${fmt(allocation.currentTotal)}; current weight = holding ÷ ${fmt(value)} × 100`
        : 'No current holdings entered, so drift is not calculated',
      `Largest drift from target = ${pct(allocation.largestDriftPct, 2)}`,
      allocation.weightsOutOfRange
        ? `The target weights add up to ${pct(allocation.weightTotalPct, 0)}, not 100% — the amounts are scaled by the portfolio value as entered`
        : 'The target weights add up to 100%',
    ]

    const summary = [
      `Portfolio value: ${fmt(value)}`,
      `Target weights total: ${pct(allocation.weightTotalPct, 1)}`,
      ...allocation.rows.map(
        (row) =>
          `${row.label}: target ${pct(row.targetWeightPct, 1)} = ${fmt(row.targetAmount)}${
            row.driftPct === null ? '' : `, drift ${pct(row.driftPct, 2)}`
          }`,
      ),
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      allocation,
      classes: parsed,
      steps,
      summary,
    }
  }, [portfolioValue, classes])

  const applyPreset = (key: string) => {
    setMode(key)
    const preset = PRESETS[key]
    if (!preset) return
    setClasses((current) => current.map((item, index) => ({ ...item, weight: String(preset.weights[index] ?? 0) })))
  }

  const updateClass = (id: string, key: 'weight' | 'current', value: string) => {
    if (key === 'weight') setMode('custom')
    setClasses((current) =>
      current.map((item) => {
        if (item.id !== id) return item
        if (key === 'weight') return { ...item, weight: value }
        return { ...item, current: value }
      }),
    )
  }

  const reset = () => {
    setPortfolioValue(DEFAULTS.value)
    setMode(DEFAULTS.mode)
    setClasses(DEFAULT_CLASSES)
  }

  const inputPanel = (
    <>
      <Field
        label="Portfolio value"
        value={portfolioValue}
        onChange={setPortfolioValue}
        type="number"
        step="any"
        hint="The amount being split across the asset classes."
      />
      <Select
        label="Risk profile"
        value={mode}
        onChange={applyPreset}
        options={[
          ...Object.entries(PRESETS).map(([key, preset]) => ({ value: key, label: preset.label })),
          { value: 'custom', label: 'Custom weights' },
        ]}
        hint="Editing a weight switches to custom weights."
      />

      <div className="min-w-0">
        <h3 className="font-display text-sm font-bold">Asset classes</h3>
        <p className="hint mt-1">
          Leave the holding column empty if you only want the split, not the drift.
        </p>
        <div className="mt-2 min-w-0 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {['Asset class', 'Target %', 'Current holding'].map((heading) => (
                  <th
                    key={heading}
                    className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {classes.map((item) => (
                <tr key={item.id}>
                  <td className="border-2 border-ink bg-card px-2 py-1.5 font-mono text-[13px]">{item.label}</td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Target weight for ${item.label}`}
                      value={item.weight}
                      onChange={(value) => updateClass(item.id, 'weight', value)}
                      type="number"
                      placeholder="0"
                    />
                  </td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Current holding in ${item.label}`}
                      value={item.current}
                      onChange={(value) => updateClass(item.id, 'current', value)}
                      type="number"
                      placeholder="—"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Portfolio"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { allocation } = result

  return (
    <ToolShell
      inputTitle="Portfolio"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Portfolio value" value={fmt(Number(portfolioValue))} tone="yellow" />
            <StatBox
              label="Target weights total"
              value={pct(allocation.weightTotalPct, 1)}
              tone={allocation.weightsOutOfRange ? 'coral' : 'mint'}
              hint={allocation.weightsOutOfRange ? 'should be 100%' : 'balanced'}
            />
            <StatBox
              label="Holdings entered"
              value={allocation.currentTotal > 0 ? fmt(allocation.currentTotal) : 'None'}
              tone="blue"
            />
            <StatBox
              label="Largest drift"
              value={allocation.currentTotal > 0 ? pct(allocation.largestDriftPct, 2) : '—'}
              tone="coral"
              hint="percentage points from target"
            />
          </StatRow>

          {allocation.weightsOutOfRange && (
            <Note tone="coral">
              The target weights add up to {pct(allocation.weightTotalPct, 1)} rather than 100%. The amounts below use
              the weights exactly as entered, so they add up to {fmt(allocation.targetTotal)} rather than the whole
              portfolio.
            </Note>
          )}

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Target allocation</h3>
            <DataTable
              head={['Asset class', 'Target %', 'Target amount', 'Current %', 'Drift', 'Rebalance']}
              rows={allocation.rows.map((row) => [
                row.label,
                pct(row.targetWeightPct, 1),
                fmt(row.targetAmount),
                row.currentWeightPct === null ? '—' : pct(row.currentWeightPct, 1),
                row.driftPct === null ? '—' : `${row.driftPct > 0 ? '+' : ''}${pct(row.driftPct, 2)}`,
                row.action === null
                  ? '—'
                  : row.action > 0
                    ? `Buy ${fmt(row.action)}`
                    : row.action < 0
                      ? `Sell ${fmt(Math.abs(row.action))}`
                      : 'In line',
              ])}
              align={['left', 'right', 'right', 'right', 'right', 'right']}
            />
          </div>

          <div className="min-w-0 border-2 border-ink bg-card p-3">
            <h3 className="font-display text-sm font-bold">How the split looks</h3>
            {allocation.rows.map((row) => (
              <div key={row.id} className="mt-2">
                <div className="flex justify-between gap-2 font-mono text-[12px]">
                  <span className="truncate">{row.label}</span>
                  <span>
                    {fmt(row.targetAmount)} ({pct(row.targetWeightPct, 1)})
                  </span>
                </div>
                <Meter percent={row.targetWeightPct} tone="blue" />
              </div>
            ))}
          </div>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative only. The risk profiles are conventional starting points rather than advice, and the split
            ignores tax, minimum holding sizes, transaction costs and the tax treatment of each asset class.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
