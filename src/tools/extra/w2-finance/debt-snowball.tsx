import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { Plus, X } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import type { Debt } from './calc-planning'
import { simulatePayoff } from './calc-planning'
import { DataTable, Field, InlineField, Note, Steps, fmt, monthsToText, pct } from './ui'

interface EditableDebt {
  id: string
  name: string
  balance: string
  rate: string
  minimum: string
}

let rowCounter = 0
const nextId = () => `debt-${(rowCounter += 1)}`

const DEFAULT_DEBTS: EditableDebt[] = [
  { id: 'd1', name: 'Store card', balance: '1200', rate: '24.9', minimum: '45' },
  { id: 'd2', name: 'Car loan', balance: '7400', rate: '9.4', minimum: '210' },
  { id: 'd3', name: 'Credit card', balance: '3100', rate: '19.9', minimum: '110' },
  { id: 'd4', name: 'Student loan', balance: '16500', rate: '5.5', minimum: '180' },
]

const DEFAULTS = { extra: '150' }

/**
 * Debt snowball calculator.
 *
 * Orders debts by balance and by interest rate, runs both strategies and
 * shows what each one costs — in interest and in months.
 */
export default function DebtSnowballCalculator({ tool }: ToolComponentProps) {
  const [debts, setDebts] = useState<EditableDebt[]>(DEFAULT_DEBTS)
  const [extra, setExtra] = useState(DEFAULTS.extra)

  const result = useMemo(() => {
    const extraValue = extra.trim() === '' ? 0 : toNumber(extra)
    if (!Number.isFinite(extraValue) || extraValue < 0) {
      return { ok: false as const, error: 'The extra monthly payment cannot be negative.' }
    }

    const parsed: Debt[] = []
    for (const row of debts) {
      const balance = toNumber(row.balance)
      const rate = toNumber(row.rate)
      const minimum = toNumber(row.minimum)
      if (!Number.isFinite(balance) || balance < 0) {
        return { ok: false as const, error: `Enter a valid balance for "${row.name || 'debt'}".` }
      }
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        return { ok: false as const, error: `Enter a valid interest rate for "${row.name || 'debt'}".` }
      }
      if (!Number.isFinite(minimum) || minimum < 0) {
        return { ok: false as const, error: `Enter a valid minimum payment for "${row.name || 'debt'}".` }
      }
      parsed.push({
        id: row.id,
        name: row.name || 'Debt',
        balance,
        annualRatePct: rate,
        minimumPayment: minimum,
      })
    }

    const live = parsed.filter((debt) => debt.balance > 0)
    if (live.length === 0) {
      return { ok: false as const, error: 'Add at least one debt with a balance above zero.' }
    }

    const snowball = simulatePayoff(live, extraValue, 'snowball')
    const avalanche = simulatePayoff(live, extraValue, 'avalanche')

    const interestDifference = avalanche.totalInterest - snowball.totalInterest
    const monthsDifference = snowball.months - avalanche.months

    const steps = [
      `Snowball order — smallest balance first: ${snowball.order.map((debt) => debt.name).join(' → ')}`,
      `Avalanche order — highest interest rate first: ${avalanche.order.map((debt) => debt.name).join(' → ')}`,
      `Total monthly budget = ${fmt(live.reduce((total, debt) => total + debt.minimumPayment, 0))} of minimums + ${fmt(extraValue)} extra = ${fmt(live.reduce((total, debt) => total + debt.minimumPayment, 0) + extraValue)}`,
      'Every debt is charged interest each month and pays its minimum; the rest of the budget goes to the target debt',
      `Snowball clears everything in ${snowball.months} months for ${fmt(snowball.totalInterest)} of interest`,
      `Avalanche clears everything in ${avalanche.months} months for ${fmt(avalanche.totalInterest)} of interest`,
    ]

    const summary = [
      `Snowball order: ${snowball.order.map((debt) => debt.name).join(' → ')}`,
      `Snowball: ${snowball.months} months, ${fmt(snowball.totalInterest)} interest`,
      `Avalanche order: ${avalanche.order.map((debt) => debt.name).join(' → ')}`,
      `Avalanche: ${avalanche.months} months, ${fmt(avalanche.totalInterest)} interest`,
      `Interest difference: ${fmt(interestDifference)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      debts: parsed,
      snowball,
      avalanche,
      interestDifference,
      monthsDifference,
      steps,
      summary,
    }
  }, [debts, extra])

  const updateRow = (id: string, key: 'name' | 'balance' | 'rate' | 'minimum', value: string) => {
    setDebts((current) =>
      current.map((row) => {
        if (row.id !== id) return row
        if (key === 'name') return { ...row, name: value }
        if (key === 'balance') return { ...row, balance: value }
        if (key === 'rate') return { ...row, rate: value }
        return { ...row, minimum: value }
      }),
    )
  }

  const addRow = () => {
    setDebts((current) => [
      ...current,
      { id: nextId(), name: 'New debt', balance: '0', rate: '0', minimum: '0' },
    ])
  }

  const removeRow = (id: string) => {
    setDebts((current) => current.filter((row) => row.id !== id))
  }

  const reset = () => {
    setDebts(DEFAULT_DEBTS)
    setExtra(DEFAULTS.extra)
  }

  const inputPanel = (
    <>
      <div className="min-w-0">
        <h3 className="font-display text-sm font-bold">Your debts</h3>
        <div className="mt-2 min-w-0 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {['Debt', 'Balance', 'Rate %', 'Minimum', ''].map((heading) => (
                  <th
                    key={heading}
                    className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide"
                  >
                    <span className="sr-only">{heading || 'Actions'}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {debts.length === 0 && (
                <tr>
                  <td colSpan={5} className="border-2 border-ink bg-card px-2 py-2 font-mono text-[13px] text-ink-400">
                    No debts yet.
                  </td>
                </tr>
              )}
              {debts.map((debt, index) => (
                <tr key={debt.id}>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Name of debt ${index + 1}`}
                      value={debt.name}
                      onChange={(value) => updateRow(debt.id, 'name', value)}
                    />
                  </td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Balance of ${debt.name || `debt ${index + 1}`}`}
                      value={debt.balance}
                      onChange={(value) => updateRow(debt.id, 'balance', value)}
                      type="number"
                      placeholder="0"
                    />
                  </td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Interest rate on ${debt.name || `debt ${index + 1}`}`}
                      value={debt.rate}
                      onChange={(value) => updateRow(debt.id, 'rate', value)}
                      type="number"
                      placeholder="0"
                    />
                  </td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <InlineField
                      label={`Minimum payment on ${debt.name || `debt ${index + 1}`}`}
                      value={debt.minimum}
                      onChange={(value) => updateRow(debt.id, 'minimum', value)}
                      type="number"
                      placeholder="0"
                    />
                  </td>
                  <td className="border-2 border-ink bg-card px-2 py-1.5">
                    <IconButton
                      label={`Remove ${debt.name || `debt ${index + 1}`}`}
                      variant="danger"
                      onClick={() => removeRow(debt.id)}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2">
          <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={addRow}>
            Add debt
          </Button>
        </div>
      </div>

      <Field
        label="Extra payment every month"
        value={extra}
        onChange={setExtra}
        type="number"
        step="any"
        hint="Added on top of every minimum payment, and rolled on as each debt is cleared."
      />
      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Debts"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { snowball, avalanche } = result

  return (
    <ToolShell
      inputTitle="Debts"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox
              label="Snowball: time to clear"
              value={monthsToText(snowball.months)}
              tone="yellow"
              hint={`${snowball.months} months`}
            />
            <StatBox label="Snowball: total interest" value={fmt(snowball.totalInterest)} tone="coral" />
            <StatBox
              label="Avalanche: time to clear"
              value={monthsToText(avalanche.months)}
              tone="blue"
              hint={`${avalanche.months} months`}
            />
            <StatBox label="Avalanche: total interest" value={fmt(avalanche.totalInterest)} tone="mint" />
          </StatRow>

          {result.interestDifference >= 0 ? (
            <Note tone="yellow">
              The snowball clears the debts {result.monthsDifference >= 0 ? `${result.monthsDifference} months sooner` : 'about as quickly'} but costs{' '}
              {fmt(result.interestDifference)} more in interest than the avalanche, which attacks the most expensive debt
              first. Small wins are motivating; the cheapest way out is always the most expensive debt first.
            </Note>
          ) : (
            <Note tone="mint">
              On these numbers the snowball is both faster and cheaper: it saves {fmt(Math.abs(result.interestDifference))}{' '}
              in interest and clears the debts {Math.abs(result.monthsDifference)} months sooner.
            </Note>
          )}

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Snowball payoff order</h3>
            <DataTable
              head={['#', 'Debt', 'Balance', 'Rate', 'Minimum', 'Cleared in month']}
              rows={snowball.order.map((debt, index) => {
                const cleared = snowball.payoffMonths.find((entry) => entry.id === debt.id)
                return [
                  index + 1,
                  debt.name,
                  fmt(debt.balance),
                  pct(debt.annualRatePct),
                  fmt(debt.minimumPayment),
                  cleared ? cleared.month : '—',
                ]
              })}
              align={['left', 'left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Avalanche payoff order</h3>
            <DataTable
              head={['#', 'Debt', 'Balance', 'Rate', 'Minimum', 'Cleared in month']}
              rows={avalanche.order.map((debt, index) => {
                const cleared = avalanche.payoffMonths.find((entry) => entry.id === debt.id)
                return [
                  index + 1,
                  debt.name,
                  fmt(debt.balance),
                  pct(debt.annualRatePct),
                  fmt(debt.minimumPayment),
                  cleared ? cleared.month : '—',
                ]
              })}
              align={['left', 'left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <Steps title="How this was calculated" items={result.steps} />

          {(snowball.neverRepaid || avalanche.neverRepaid) && (
            <Note tone="coral">
              One of the strategies never clears the debts: the monthly budget does not cover the interest, so the
              balances grow. Raise the extra payment until it clears the interest every month.
            </Note>
          )}

          <Note tone="blue">
            Illustrative: interest is charged monthly on the balance at the start of each month, minimums are paid as
            listed, and the rest of the budget always goes to the target debt. Late fees, promotions and interest-only
            periods are not modelled.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </div>
      }
    />
  )
}
