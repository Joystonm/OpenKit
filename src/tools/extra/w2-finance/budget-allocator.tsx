import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import type { BudgetBucket } from './calc-planning'
import { allocateBudget } from './calc-planning'
import { DataTable, Field, Meter, Note, Select, Steps, fmt, pct } from './ui'

/** The classic rules, expressed as needs / wants / savings percentages. */
const PRESETS: Record<string, { label: string; needs: number; wants: number; savings: number }> = {
  '50-30-20': { label: '50 / 30 / 20 rule', needs: 50, wants: 30, savings: 20 },
  '60-20-20': { label: '60 / 20 / 20 rule', needs: 60, wants: 20, savings: 20 },
  '70-20-10': { label: '70 / 20 / 10 rule', needs: 70, wants: 20, savings: 10 },
  '50-20-30': { label: '50 / 20 / 30 rule', needs: 50, wants: 20, savings: 30 },
}

const DEFAULTS = {
  income: '3200',
  mode: '50-30-20',
  needsPct: '50',
  wantsPct: '30',
  savingsPct: '20',
  needsActual: '',
  wantsActual: '',
  savingsActual: '',
}

/**
 * Budget allocator.
 *
 * Splits net income across the needs, wants and savings buckets using one of
 * the well-known rules (or custom percentages) and shows what is left over.
 */
export default function BudgetAllocator({ tool }: ToolComponentProps) {
  const [income, setIncome] = useState(DEFAULTS.income)
  const [mode, setMode] = useState(DEFAULTS.mode)
  const [needsPct, setNeedsPct] = useState(DEFAULTS.needsPct)
  const [wantsPct, setWantsPct] = useState(DEFAULTS.wantsPct)
  const [savingsPct, setSavingsPct] = useState(DEFAULTS.savingsPct)
  const [needsActual, setNeedsActual] = useState(DEFAULTS.needsActual)
  const [wantsActual, setWantsActual] = useState(DEFAULTS.wantsActual)
  const [savingsActual, setSavingsActual] = useState(DEFAULTS.savingsActual)

  const result = useMemo(() => {
    const incomeValue = toNumber(income)
    if (!Number.isFinite(incomeValue) || incomeValue <= 0) {
      return { ok: false as const, error: 'Enter a net income greater than zero.' }
    }

    const preset = PRESETS[mode]
    const needs = preset ? preset.needs : toNumber(needsPct)
    const wants = preset ? preset.wants : toNumber(wantsPct)
    const savings = preset ? preset.savings : toNumber(savingsPct)

    for (const [label, value] of [
      ['needs', needs],
      ['wants', wants],
      ['savings', savings],
    ] as const) {
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        return { ok: false as const, error: `Enter a percentage between 0% and 100% for ${label}.` }
      }
    }

    const readActual = (value: string): number | null => {
      if (value.trim() === '') return null
      const parsed = toNumber(value)
      if (!Number.isFinite(parsed) || parsed < 0) {
        return null
      }
      return parsed
    }

    const actualNeeds = readActual(needsActual)
    const actualWants = readActual(wantsActual)
    const actualSavings = readActual(savingsActual)
    const hasInvalidActual =
      (needsActual.trim() !== '' && actualNeeds === null) ||
      (wantsActual.trim() !== '' && actualWants === null) ||
      (savingsActual.trim() !== '' && actualSavings === null)
    if (hasInvalidActual) {
      return { ok: false as const, error: 'Enter a valid amount for the actual spending.' }
    }

    const buckets: BudgetBucket[] = [
      { key: 'needs', label: 'Needs', pct: needs, actual: actualNeeds },
      { key: 'wants', label: 'Wants', pct: wants, actual: actualWants },
      { key: 'savings', label: 'Savings and debt payments', pct: savings, actual: actualSavings },
    ]

    const plan = allocateBudget(incomeValue, buckets)
    const actualEntered = plan.rows.some((row) => row.actual !== null)

    const steps = [
      `Net income = ${fmt(incomeValue)} a month`,
      preset
        ? `The ${preset.label} splits the income into ${pct(needs, 0)} needs, ${pct(wants, 0)} wants and ${pct(savings, 0)} savings`
        : `Custom split: ${pct(needs, 0)} needs, ${pct(wants, 0)} wants and ${pct(savings, 0)} savings`,
      `Amounts: needs ${fmt(incomeValue)} × ${pct(needs, 0)} = ${fmt((incomeValue * needs) / 100)}, wants ${fmt((incomeValue * wants) / 100)}, savings ${fmt((incomeValue * savings) / 100)}`,
      `Total allocated = ${fmt(plan.allocated)}`,
      plan.percentagesOutOfRange
        ? `The percentages add up to ${pct(plan.pctTotal, 0)}, so ${fmt(plan.leftOver)} of the income is not allocated`
        : 'The percentages add up to 100%, so nothing is left unallocated',
      actualEntered
        ? `Actual spending of ${fmt(plan.actualTotal)} leaves ${fmt(plan.unspent)} of the income unspent`
        : 'No actual spending entered, so only the budgeted split is shown',
    ]

    const summary = [
      `Net income: ${fmt(incomeValue)}`,
      ...plan.rows.map((row) => `${row.label}: ${pct(row.pct, 0)} = ${fmt(row.amount)}`),
      `Left over: ${fmt(plan.leftOver)}`,
      actualEntered ? `Unspent after actuals: ${fmt(plan.unspent)}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    return {
      ok: true as const,
      error: null,
      plan,
      income: incomeValue,
      actualEntered,
      presetLabel: preset ? preset.label : 'Custom split',
      steps,
      summary,
    }
  }, [income, mode, needsPct, wantsPct, savingsPct, needsActual, wantsActual, savingsActual])

  const applyPreset = (key: string) => {
    setMode(key)
    const preset = PRESETS[key]
    if (!preset) return
    setNeedsPct(String(preset.needs))
    setWantsPct(String(preset.wants))
    setSavingsPct(String(preset.savings))
  }

  const reset = () => {
    setIncome(DEFAULTS.income)
    setMode(DEFAULTS.mode)
    setNeedsPct(DEFAULTS.needsPct)
    setWantsPct(DEFAULTS.wantsPct)
    setSavingsPct(DEFAULTS.savingsPct)
    setNeedsActual(DEFAULTS.needsActual)
    setWantsActual(DEFAULTS.wantsActual)
    setSavingsActual(DEFAULTS.savingsActual)
  }

  const inputPanel = (
    <>
      <Field
        label="Net income per month"
        value={income}
        onChange={setIncome}
        type="number"
        step="any"
        hint="Take-home pay, after tax and deductions."
      />
      <Select
        label="Budget rule"
        value={mode}
        onChange={applyPreset}
        options={[
          ...Object.entries(PRESETS).map(([key, preset]) => ({ value: key, label: preset.label })),
          { value: 'custom', label: 'Custom percentages' },
        ]}
        hint="Choose a rule, then fine-tune the percentages below."
      />

      {mode === 'custom' && (
        <div className="min-w-0 border-2 border-ink bg-card p-3">
          <h3 className="font-display text-sm font-bold">Your percentages</h3>
          <div className="mt-2 flex flex-col gap-2">
            <Field label="Needs %" value={needsPct} onChange={setNeedsPct} type="number" step="any" placeholder="50" />
            <Field label="Wants %" value={wantsPct} onChange={setWantsPct} type="number" step="any" placeholder="30" />
            <Field
              label="Savings and debt %"
              value={savingsPct}
              onChange={setSavingsPct}
              type="number"
              step="any"
              placeholder="20"
            />
          </div>
        </div>
      )}

      <div className="min-w-0 border-2 border-ink bg-card p-3">
        <h3 className="font-display text-sm font-bold">What you actually spend (optional)</h3>
        <div className="mt-2 flex flex-col gap-2">
          <Field
            label="Actual needs spending"
            value={needsActual}
            onChange={setNeedsActual}
            type="number"
            step="any"
            placeholder="—"
          />
          <Field
            label="Actual wants spending"
            value={wantsActual}
            onChange={setWantsActual}
            type="number"
            step="any"
            placeholder="—"
          />
          <Field
            label="Actual savings put away"
            value={savingsActual}
            onChange={setSavingsActual}
            type="number"
            step="any"
            placeholder="—"
          />
        </div>
      </div>

      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Budget"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { plan } = result

  return (
    <ToolShell
      inputTitle="Budget"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Net income" value={fmt(result.income)} tone="yellow" />
            <StatBox label="Needs" value={fmt(plan.rows[0]?.amount ?? 0)} tone="mint" />
            <StatBox label="Wants" value={fmt(plan.rows[1]?.amount ?? 0)} tone="blue" />
            <StatBox label="Savings and debt" value={fmt(plan.rows[2]?.amount ?? 0)} tone="coral" />
          </StatRow>

          <StatRow>
            <StatBox
              label="Left over"
              value={fmt(plan.leftOver)}
              tone={plan.leftOver < 0 ? 'coral' : 'mint'}
              hint={plan.leftOver < 0 ? 'over-allocated' : 'unallocated'}
            />
            <StatBox label="Total allocated" value={fmt(plan.allocated)} tone="yellow" />
            <StatBox
              label="Unspent after actuals"
              value={result.actualEntered ? fmt(plan.unspent) : '—'}
              tone="blue"
              hint={result.actualEntered ? 'after what you spent' : 'no actuals entered'}
            />
            <StatBox
              label="Percentages total"
              value={pct(plan.pctTotal, 0)}
              tone={plan.percentagesOutOfRange ? 'coral' : 'mint'}
            />
          </StatRow>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">The split ({result.presetLabel})</h3>
            <DataTable
              head={['Bucket', 'Share', 'Budgeted', 'Actual', 'Left in the bucket']}
              rows={plan.rows.map((row) => [
                row.label,
                pct(row.pct, 0),
                fmt(row.amount),
                row.actual === null ? '—' : fmt(row.actual),
                row.variance === null ? '—' : fmt(row.variance),
              ])}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <div className="min-w-0 border-2 border-ink bg-card p-3">
            <h3 className="font-display text-sm font-bold">Where the money goes</h3>
            {plan.rows.map((row) => (
              <div key={row.key} className="mt-2">
                <div className="flex justify-between gap-2 font-mono text-[12px]">
                  <span className="truncate">{row.label}</span>
                  <span>
                    {fmt(row.amount)} ({pct(row.pct, 0)})
                  </span>
                </div>
                <Meter percent={row.pct} tone={row.key === 'needs' ? 'mint' : row.key === 'wants' ? 'blue' : 'coral'} />
              </div>
            ))}
          </div>

          {plan.percentagesOutOfRange && (
            <Note tone="coral">
              The percentages add up to {pct(plan.pctTotal, 0)} rather than 100%, so {fmt(Math.abs(plan.leftOver))}{' '}
              {plan.leftOver >= 0 ? 'of the income is not allocated to any bucket' : 'more is allocated than there is income'}.
            </Note>
          )}

          {result.actualEntered && plan.unspent > 0 && (
            <Note tone="yellow">
              You actually spend {fmt(plan.actualTotal)} of your {fmt(result.income)}, which leaves{' '}
              {fmt(plan.unspent)} unspent. Moving that into the savings bucket turns the budget into a plan.
            </Note>
          )}

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Illustrative: the rules are popular guidelines rather than a formula for your life, and the split ignores
            debt repayments above the minimum, irregular income and the cost of living where you live.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
