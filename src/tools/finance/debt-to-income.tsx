import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { X } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, InlineField, Note, Steps, fmt, pct, toNum } from './ui'

interface Debt {
  id: string
  label: string
  amount: string
}

let debtCounter = 0
const nextId = () => `debt-${(debtCounter += 1)}`

const DEFAULT_DEBTS: Debt[] = [
  { id: 'd1', label: 'Rent or mortgage', amount: '1200' },
  { id: 'd2', label: 'Car loans', amount: '350' },
  { id: 'd3', label: 'Credit cards', amount: '180' },
  { id: 'd4', label: 'Student loans', amount: '0' },
  { id: 'd5', label: 'Other loans', amount: '0' },
]

const BANDS = [
  { max: 20, label: 'Excellent', tone: 'bg-accent-mint', text: 'Lenders see this as very low risk.' },
  { max: 35, label: 'Good', tone: 'bg-accent-yellow', text: 'Comfortably within what most lenders accept.' },
  { max: 39, label: 'Borderline', tone: 'bg-accent-yellow', text: 'Some lenders accept up to 36–39%, but it is tight.' },
  { max: 43, label: 'High', tone: 'bg-accent-coral', text: 'Above the ~43% ceiling many mortgage lenders use.' },
  { max: 50, label: 'Very high', tone: 'bg-accent-coral', text: 'Likely to be rejected by most lenders.' },
  { max: Infinity, label: 'Extremely high', tone: 'bg-accent-coral', text: 'Likely to be rejected by most lenders.' },
]

/**
 * Debt to income ratio calculator.
 *
 * Adds up monthly debt payments against gross monthly income and puts the
 * result into the bands lenders actually talk about.
 */
export default function DebtToIncomeCalculator({ tool }: ToolComponentProps) {
  const [income, setIncome] = useState('4500')
  const [debts, setDebts] = useState<Debt[]>(DEFAULT_DEBTS)

  const result = useMemo(() => {
    const gross = toNum(income)
    if (!Number.isFinite(gross)) return { ok: false as const, error: 'Enter your gross monthly income.' }
    if (gross <= 0) return { ok: false as const, error: 'Gross monthly income must be greater than zero.' }

    const parsed = debts.map((debt) => ({ label: debt.label, amount: toNum(debt.amount) }))
    const bad = parsed.find((item) => !Number.isFinite(item.amount))
    if (bad) return { ok: false as const, error: `Enter a valid monthly amount for "${bad.label}".` }
    if (parsed.some((item) => item.amount < 0)) return { ok: false as const, error: 'Debt payments cannot be negative.' }

    const total = parsed.reduce((sum, item) => sum + item.amount, 0)
    const dti = (total / gross) * 100
    const housing = parsed[0]?.amount ?? 0
    const frontEnd = (housing / gross) * 100
    const disposable = gross - total

    const band = BANDS.find((item) => dti <= item.max) ?? BANDS[BANDS.length - 1]
    const nextBand = BANDS.find((item) => item.max > dti)

    const rows: (string | number)[][] = [
      ...parsed.map((item) => [item.label || 'Debt', fmt(item.amount), pct((item.amount / gross) * 100)]),
      ['Total debt payments', fmt(total), pct(dti)],
      ['Gross monthly income', fmt(gross), '100.00%'],
      ['Disposable income after debts', fmt(disposable), pct((disposable / gross) * 100)],
    ]

    const steps = [
      `Total monthly debt payments = ${parsed.map((item) => fmt(item.amount)).join(' + ')} = ${fmt(total)}`,
      `DTI = Total debt payments ÷ Gross monthly income × 100 = ${fmt(total)} ÷ ${fmt(gross)} × 100 = ${pct(dti)}`,
      `Housing (front-end) ratio = Housing payment ÷ Gross income × 100 = ${fmt(housing)} ÷ ${fmt(gross)} × 100 = ${pct(frontEnd)}`,
      `Disposable income = Gross income − Debt payments = ${fmt(gross)} − ${fmt(total)} = ${fmt(disposable)}`,
    ]

    const summary = [
      `Gross monthly income: ${fmt(gross)}`,
      `Total debt payments: ${fmt(total)}`,
      `Debt to income ratio: ${pct(dti)} (${band.label})`,
      `Housing ratio: ${pct(frontEnd)}`,
      `Disposable income: ${fmt(disposable)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      total,
      dti,
      frontEnd,
      disposable,
      band,
      nextBand,
      rows,
      steps,
      summary,
    }
  }, [income, debts])

  const updateDebt = (id: string, key: 'label' | 'amount', value: string) => {
    setDebts((current) => current.map((debt) => (debt.id === id ? { ...debt, [key]: value } : debt)))
  }

  const reset = () => {
    setIncome('4500')
    setDebts(DEFAULT_DEBTS)
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Income and debts"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Gross monthly income" value={income} onChange={setIncome} type="number" step="any" />
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Income and debts"
      outputTitle={tool.name}
      input={
        <>
          <Field
            label="Gross monthly income"
            value={income}
            onChange={setIncome}
            type="number"
            step="any"
            hint="Before tax and deductions, including bonuses and overtime where lenders count them."
          />

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Monthly debt payments</h3>
            <p className="hint mt-1">Enter what you pay each month on each debt, including interest.</p>
            <div className="mt-2 min-w-0 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      Debt
                    </th>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      Monthly payment
                    </th>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {debts.map((debt, index) => (
                    <tr key={debt.id}>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <InlineField
                          label={`Name of debt ${index + 1}`}
                          value={debt.label}
                          onChange={(value) => updateDebt(debt.id, 'label', value)}
                        />
                      </td>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <InlineField
                          label={`Monthly payment for ${debt.label || `debt ${index + 1}`}`}
                          value={debt.amount}
                          onChange={(value) => updateDebt(debt.id, 'amount', value)}
                          type="number"
                          placeholder="0"
                        />
                      </td>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <IconButton
                          label={`Remove ${debt.label || `debt ${index + 1}`}`}
                          variant="danger"
                          onClick={() => setDebts((current) => current.filter((item) => item.id !== debt.id))}
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDebts((current) => [...current, { id: nextId(), label: 'Other debt', amount: '0' }])}
              >
                Add debt
              </Button>
              <Button size="sm" onClick={reset}>
                Reset
              </Button>
            </div>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Debt to income" value={pct(result.dti)} tone="yellow" />
            <StatBox label="Housing ratio" value={pct(result.frontEnd)} tone="blue" hint="front-end ratio" />
            <StatBox label="Total debt payments" value={fmt(result.total)} />
            <StatBox label="Disposable income" value={fmt(result.disposable)} tone="mint" />
          </StatRow>

          <div className="min-w-0 border-2 border-ink bg-card p-3">
            <div className="font-display text-sm font-bold">
              {result.band.label} — {pct(result.dti)}
            </div>
            <div className="mt-1 h-4 w-full border-2 border-ink bg-paper">
              <div
                className={`h-full ${result.band.tone}`}
                style={{ width: `${Math.min(100, Math.max(2, (result.dti / 60) * 100))}%` }}
              />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-600">{result.band.text}</p>
            {result.nextBand && (
              <p className="mt-1 text-[13px] leading-relaxed text-ink-600">
                The next band up starts at {pct(result.nextBand.max)}.
              </p>
            )}
          </div>

          <DataTable head={['Item', 'Monthly amount', '% of income']} rows={result.rows} align={['left', 'right', 'right']} />

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Lenders normally look at gross income and the minimum payment on each debt, not the balance. The housing
            figure is usually judged separately (front-end ratio), and many mortgage lenders cap total debt at around
            43% of income. Credit cards, student loans and car loans all count, though some lenders ignore small
            balances. This is a guide, not an approval decision.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
