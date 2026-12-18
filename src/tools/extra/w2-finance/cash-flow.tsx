import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { Plus, X } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { toNumber } from './calc-core'
import type { CashFlowFrequency, CashFlowItem } from './calc-planning'
import { monthlyEquivalent, projectCashFlow } from './calc-planning'
import { DataTable, Field, InlineField, InlineSelect, Note, Steps, fmt, monthsToText, pct, toCsv } from './ui'

interface EditableRow {
  id: string
  name: string
  amount: string
  frequency: CashFlowFrequency
}

let rowCounter = 0
const nextId = () => `cf-${(rowCounter += 1)}`

const FREQUENCY_OPTIONS: { value: string; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

const DEFAULT_INCOME: EditableRow[] = [
  { id: 'in-1', name: 'Salary', amount: '3200', frequency: 'monthly' },
  { id: 'in-2', name: 'Side work', amount: '250', frequency: 'monthly' },
]

const DEFAULT_EXPENSES: EditableRow[] = [
  { id: 'ex-1', name: 'Rent', amount: '1200', frequency: 'monthly' },
  { id: 'ex-2', name: 'Groceries', amount: '120', frequency: 'weekly' },
  { id: 'ex-3', name: 'Utilities', amount: '180', frequency: 'monthly' },
  { id: 'ex-4', name: 'Travel', amount: '600', frequency: 'yearly' },
]

const DEFAULTS = {
  opening: '1500',
  months: '12',
}

/**
 * Monthly cash flow calculator.
 *
 * Projects the running balance from a list of income and expense items and
 * shows the month the balance first goes negative.
 */
export default function CashFlowCalculator({ tool }: ToolComponentProps) {
  const [opening, setOpening] = useState(DEFAULTS.opening)
  const [months, setMonths] = useState(DEFAULTS.months)
  const [income, setIncome] = useState<EditableRow[]>(DEFAULT_INCOME)
  const [expenses, setExpenses] = useState<EditableRow[]>(DEFAULT_EXPENSES)

  const result = useMemo(() => {
    const openingValue = toNumber(opening)
    const monthsValue = Math.round(toNumber(months))

    if (!Number.isFinite(openingValue)) {
      return { ok: false as const, error: 'Enter the balance you start the month with.' }
    }
    if (!Number.isFinite(monthsValue) || monthsValue < 1 || monthsValue > 120) {
      return { ok: false as const, error: 'Enter a projection length between 1 and 120 months.' }
    }

    const parse = (rows: EditableRow[], label: string) => {
      const parsed: CashFlowItem[] = []
      for (const row of rows) {
        const amount = toNumber(row.amount)
        if (!Number.isFinite(amount)) {
          return { ok: false as const, error: `Enter a valid amount for "${row.name || label}".` }
        }
        if (amount < 0) {
          return { ok: false as const, error: `"${row.name || label}" cannot be negative.` }
        }
        parsed.push({
          id: row.id,
          name: row.name,
          amount,
          direction: label === 'income' ? 'income' : 'expense',
          frequency: row.frequency,
        })
      }
      return { ok: true as const, error: null, items: parsed }
    }

    const incomeResult = parse(income, 'income')
    if (!incomeResult.ok) return { ok: false as const, error: incomeResult.error }
    const expenseResult = parse(expenses, 'expense')
    if (!expenseResult.ok) return { ok: false as const, error: expenseResult.error }

    const items = [...incomeResult.items, ...expenseResult.items]
    const projection = projectCashFlow({ items, openingBalance: openingValue, months: monthsValue })

    const incomeLines = incomeResult.items
      .map((item) => `${item.name || 'Income'} ${fmt(item.amount)} ${item.frequency} = ${fmt(monthlyEquivalent(item.amount, item.frequency))}/mo`)
      .join(', ')
    const expenseLines = expenseResult.items
      .map((item) => `${item.name || 'Expense'} ${fmt(item.amount)} ${item.frequency} = ${fmt(monthlyEquivalent(item.amount, item.frequency))}/mo`)
      .join(', ')

    const steps = [
      `Income each month: ${incomeLines || 'nothing'}`,
      `Expenses each month: ${expenseLines || 'nothing'}`,
      `Net each month = ${fmt(projection.monthlyIncome)} − ${fmt(projection.monthlyExpenses)} = ${fmt(projection.monthlyNet)}`,
      `Opening balance ${fmt(openingValue)} + ${fmt(projection.monthlyNet)} a month is projected for ${monthsValue} months`,
      projection.firstNegativeMonth === null
        ? 'The balance never goes negative inside the projection'
        : `The balance first goes negative in month ${projection.firstNegativeMonth}`,
      `Lowest balance = ${fmt(projection.lowestBalance)} in month ${projection.lowestBalanceMonth}`,
    ]

    const summary = [
      `Monthly income: ${fmt(projection.monthlyIncome)}`,
      `Monthly expenses: ${fmt(projection.monthlyExpenses)}`,
      `Monthly net: ${fmt(projection.monthlyNet)}`,
      `First negative month: ${projection.firstNegativeMonth ?? 'none'}`,
      `Lowest balance: ${fmt(projection.lowestBalance)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      projection,
      incomeRows: incomeResult.items,
      expenseRows: expenseResult.items,
      steps,
      summary,
    }
  }, [opening, months, income, expenses])

  const updateRow = (
    list: 'income' | 'expenses',
    id: string,
    key: 'name' | 'amount' | 'frequency',
    value: string,
  ) => {
    const setter = list === 'income' ? setIncome : setExpenses
    setter((current) =>
      current.map((row) => {
        if (row.id !== id) return row
        if (key === 'name') return { ...row, name: value }
        if (key === 'amount') return { ...row, amount: value }
        return { ...row, frequency: value as CashFlowFrequency }
      }),
    )
  }

  const addRow = (list: 'income' | 'expenses') => {
    const setter = list === 'income' ? setIncome : setExpenses
    setter((current) => [
      ...current,
      { id: nextId(), name: list === 'income' ? 'New income' : 'New expense', amount: '0', frequency: 'monthly' },
    ])
  }

  const removeRow = (list: 'income' | 'expenses', id: string) => {
    const setter = list === 'income' ? setIncome : setExpenses
    setter((current) => current.filter((row) => row.id !== id))
  }

  const reset = () => {
    setOpening(DEFAULTS.opening)
    setMonths(DEFAULTS.months)
    setIncome(DEFAULT_INCOME)
    setExpenses(DEFAULT_EXPENSES)
  }

  const renderList = (list: 'income' | 'expenses', title: string, rows: EditableRow[]) => (
    <div className="min-w-0">
      <h3 className="font-display text-sm font-bold">{title}</h3>
      <div className="mt-2 min-w-0 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {['Item', 'Amount', 'Repeats', ''].map((heading) => (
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
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="border-2 border-ink bg-card px-2 py-2 font-mono text-[13px] text-ink-400">
                  No items yet.
                </td>
              </tr>
            )}
            {rows.map((row, index) => (
              <tr key={row.id}>
                <td className="border-2 border-ink bg-card px-2 py-1.5">
                  <InlineField
                    label={`Name of ${title.toLowerCase().replace(/s$/, '')} ${index + 1}`}
                    value={row.name}
                    onChange={(value) => updateRow(list, row.id, 'name', value)}
                  />
                </td>
                <td className="border-2 border-ink bg-card px-2 py-1.5">
                  <InlineField
                    label={`Amount for ${row.name || `item ${index + 1}`}`}
                    value={row.amount}
                    onChange={(value) => updateRow(list, row.id, 'amount', value)}
                    type="number"
                    placeholder="0"
                  />
                </td>
                <td className="border-2 border-ink bg-card px-2 py-1.5">
                  <InlineSelect
                    label={`How often ${row.name || `item ${index + 1}`} repeats`}
                    value={row.frequency}
                    onChange={(value) =>
                      updateRow(list, row.id, 'frequency', value as CashFlowFrequency)
                    }
                    options={FREQUENCY_OPTIONS}
                  />
                </td>
                <td className="border-2 border-ink bg-card px-2 py-1.5">
                  <IconButton
                    label={`Remove ${row.name || `item ${index + 1}`}`}
                    variant="danger"
                    onClick={() => removeRow(list, row.id)}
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
        <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => addRow(list)}>
          Add {list === 'income' ? 'income' : 'expense'}
        </Button>
      </div>
    </div>
  )

  const inputPanel = (
    <>
      <Field
        label="Opening balance"
        value={opening}
        onChange={setOpening}
        type="number"
        step="any"
        hint="What is in the account at the start of month 1."
      />
      <Field
        label="Project for (months)"
        value={months}
        onChange={setMonths}
        type="number"
        step="1"
        hint="How many months to project."
      />
      {renderList('income', 'Income', income)}
      {renderList('expenses', 'Expenses', expenses)}
      <Button onClick={reset}>Reset</Button>
    </>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Cash flow"
        outputTitle={tool.name}
        input={inputPanel}
        output={<ErrorState message={result.error} />}
      />
    )
  }

  const { projection } = result
  const negative = projection.firstNegativeMonth !== null

  return (
    <ToolShell
      inputTitle="Cash flow"
      outputTitle={tool.name}
      input={inputPanel}
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Monthly income" value={fmt(projection.monthlyIncome)} tone="mint" />
            <StatBox label="Monthly expenses" value={fmt(projection.monthlyExpenses)} tone="coral" />
            <StatBox
              label="Monthly net"
              value={fmt(projection.monthlyNet)}
              tone={projection.monthlyNet < 0 ? 'coral' : 'yellow'}
              hint={projection.monthlyNet < 0 ? 'spending more than you earn' : 'surplus each month'}
            />
            <StatBox
              label="First negative month"
              value={negative ? `Month ${projection.firstNegativeMonth}` : 'None'}
              tone={negative ? 'coral' : 'mint'}
              hint={negative ? monthsToText(projection.firstNegativeMonth as number) : 'the balance holds'}
            />
          </StatRow>

          <StatRow>
            <StatBox label="Lowest balance" value={fmt(projection.lowestBalance)} tone="coral" />
            <StatBox label="Total income" value={fmt(projection.totalIncome)} tone="mint" />
            <StatBox label="Total expenses" value={fmt(projection.totalExpenses)} tone="coral" />
            <StatBox
              label="Change over the period"
              value={fmt(projection.monthlyNet * projection.rows.length)}
              tone="blue"
            />
          </StatRow>

          {negative ? (
            <Note tone="coral">
              The balance turns negative in month {projection.firstNegativeMonth} — about{' '}
              {monthsToText(projection.firstNegativeMonth as number)} in. You would need{' '}
              {fmt(Math.abs(projection.monthlyNet))} more a month, or about{' '}
              {fmt(Math.abs(projection.monthlyNet) * (projection.firstNegativeMonth as number))} of savings, to keep the
              account above zero.
            </Note>
          ) : (
            <Note tone="mint">
              The balance never goes negative over the {projection.rows.length} months projected. Every month the
              balance moves by {fmt(projection.monthlyNet)}, or {pct((projection.monthlyNet / Math.max(projection.monthlyIncome, 1)) * 100, 1)}{' '}
              of the income.
            </Note>
          )}

          <Steps title="How this was calculated" items={result.steps} />

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Monthly projection</h3>
            <DataTable
              head={['Month', 'Income', 'Expenses', 'Net', 'Balance']}
              rows={projection.rows.map((row) => [
                row.month,
                fmt(row.income),
                fmt(row.expenses),
                fmt(row.net),
                fmt(row.balance),
              ])}
              align={['left', 'right', 'right', 'right', 'right']}
            />
          </div>

          <Note tone="blue">
            Illustrative: every item is assumed to repeat unchanged for the whole projection, with no tax, interest or
            one-off bills.
          </Note>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.summary} label="Copy summary" />
            <DownloadButton
              value={toCsv(
                ['Month', 'Income', 'Expenses', 'Net', 'Balance'],
                projection.rows.map((row) => [
                  row.month,
                  row.income.toFixed(2),
                  row.expenses.toFixed(2),
                  row.net.toFixed(2),
                  row.balance.toFixed(2),
                ]),
              )}
              filename="cash-flow-projection.csv"
              mime="text/csv;charset=utf-8"
              label="Download projection"
              size="sm"
            />
          </div>
        </div>
      }
    />
  )
}
