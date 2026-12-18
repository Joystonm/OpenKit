import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import {
  formatAmount,
  formatPercent,
  splitExpenses,
  toNumber,
  UNALLOCATED_BUCKET,
  type ExpenseBucket,
  type ExpenseItem,
  type ExpenseMode,
} from './helpers'
import { LiveRegion, Meter, NumberField, ResultBlock, SelectField, TextField } from './ui'

interface ExpenseDraft {
  id: string
  description: string
  amount: string
}

interface BucketDraft {
  id: string
  name: string
  keyword: string
  percentage: string
}

const DEFAULT_EXPENSES: ExpenseDraft[] = [
  { id: 'e1', description: 'Facebook ads — March', amount: '1200' },
  { id: 'e2', description: 'Google Ads — March', amount: '800' },
  { id: 'e3', description: 'Contractor — website build', amount: '2500' },
  { id: 'e4', description: 'Hosting and domains', amount: '120' },
  { id: 'e5', description: 'Team offsite lunch', amount: '260' },
]

const DEFAULT_BUCKETS: BucketDraft[] = [
  { id: 'b1', name: 'Marketing', keyword: 'ads', percentage: '50' },
  { id: 'b2', name: 'Contractors', keyword: 'contractor', percentage: '30' },
  { id: 'b3', name: 'Everything else', keyword: '', percentage: '20' },
]

let nextId = 0
function freshId(prefix: string): string {
  nextId += 1
  return `${prefix}${nextId}`
}

/**
 * Split a list of expenses into percentage buckets, either by a keyword rule
 * or proportionally, and report the total per category.
 */
export default function ExpenseCategorySplitterTool({ tool }: ToolComponentProps) {
  void tool

  const [mode, setMode] = useState<ExpenseMode>('rule')
  const [expenses, setExpenses] = useState<ExpenseDraft[]>(DEFAULT_EXPENSES)
  const [buckets, setBuckets] = useState<BucketDraft[]>(DEFAULT_BUCKETS)

  const parsedExpenses: ExpenseItem[] = useMemo(
    () =>
      expenses.map((expense) => ({
        id: expense.id,
        description: expense.description,
        amount: toNumber(expense.amount, 0),
      })),
    [expenses],
  )

  const parsedBuckets: ExpenseBucket[] = useMemo(
    () =>
      buckets.map((bucket) => ({
        id: bucket.id,
        name: bucket.name.trim() || 'Bucket',
        keyword: bucket.keyword,
        percentage: toNumber(bucket.percentage, 0),
      })),
    [buckets],
  )

  const result = useMemo(
    () => splitExpenses(parsedExpenses, parsedBuckets, mode),
    [parsedExpenses, parsedBuckets, mode],
  )

  const updateExpense = (id: string, key: keyof ExpenseDraft, value: string) => {
    setExpenses((current) =>
      current.map((expense) => (expense.id === id ? { ...expense, [key]: value } : expense)),
    )
  }

  const updateBucket = (id: string, key: keyof BucketDraft, value: string) => {
    setBuckets((current) =>
      current.map((bucket) => (bucket.id === id ? { ...bucket, [key]: value } : bucket)),
    )
  }

  const addExpense = () => {
    setExpenses((current) => [
      ...current,
      { id: freshId('e'), description: 'New expense', amount: '0' },
    ])
  }

  const removeExpense = (id: string) => {
    setExpenses((current) =>
      current.length <= 1 ? current : current.filter((expense) => expense.id !== id),
    )
  }

  const addBucket = () => {
    setBuckets((current) => [
      ...current,
      { id: freshId('b'), name: `Bucket ${current.length + 1}`, keyword: '', percentage: '0' },
    ])
  }

  const removeBucket = (id: string) => {
    setBuckets((current) =>
      current.length <= 1 ? current : current.filter((bucket) => bucket.id !== id),
    )
  }

  const reset = () => {
    setMode('rule')
    setExpenses(DEFAULT_EXPENSES)
    setBuckets(DEFAULT_BUCKETS)
  }

  const report = [
    `Total expenses: ${formatAmount(result.total)}`,
    ...result.bucketTotals.map(
      (bucket) =>
        `${bucket.name} — ${formatAmount(bucket.total)} (${formatPercent(bucket.actualPercent)} of total, target ${formatPercent(bucket.targetPercent)})`,
    ),
    `Unallocated: ${formatAmount(result.unallocated)}`,
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Expenses and buckets"
      outputTitle="Category totals"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <SelectField
            id="biz-expense-mode"
            label="Allocation method"
            value={mode}
            onChange={(value) => setMode(value as ExpenseMode)}
            options={[
              { value: 'rule', label: 'By keyword rule' },
              { value: 'proportional', label: 'Proportional to target %' },
            ]}
            hint={
              mode === 'rule'
                ? 'Each expense goes to the first bucket whose keyword appears in its description.'
                : 'Every expense is split across the buckets in proportion to their target percentages.'
            }
          />

          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">Expenses</div>
            <div className="mt-3 flex flex-col gap-3">
              {expenses.map((expense, index) => (
                <div key={expense.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[140px] flex-1">
                    <TextField
                      id={`biz-expense-desc-${expense.id}`}
                      label={`Expense ${index + 1}`}
                      value={expense.description}
                      onChange={(value) => updateExpense(expense.id, 'description', value)}
                      placeholder="Facebook ads — March"
                    />
                  </div>
                  <div className="min-w-[110px] flex-1">
                    <NumberField
                      id={`biz-expense-amount-${expense.id}`}
                      label="Amount"
                      value={expense.amount}
                      onChange={(value) => updateExpense(expense.id, 'amount', value)}
                      min={0}
                      step={10}
                    />
                  </div>
                  <IconButton
                    label={`Remove expense ${index + 1}`}
                    variant="danger"
                    onClick={() => removeExpense(expense.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={addExpense}
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                Add expense
              </Button>
            </div>
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">Buckets</div>
            <p className="hint mt-1">
              Target percentages should add up to 100. The keyword decides which expenses land in the
              bucket in rule mode.
            </p>
            <div className="mt-3 flex flex-col gap-3">
              {buckets.map((bucket, index) => (
                <div key={bucket.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[120px] flex-1">
                    <TextField
                      id={`biz-bucket-name-${bucket.id}`}
                      label={`Bucket ${index + 1} name`}
                      value={bucket.name}
                      onChange={(value) => updateBucket(bucket.id, 'name', value)}
                      placeholder="Marketing"
                    />
                  </div>
                  <div className="min-w-[110px] flex-1">
                    <TextField
                      id={`biz-bucket-keyword-${bucket.id}`}
                      label="Keyword"
                      value={bucket.keyword}
                      onChange={(value) => updateBucket(bucket.id, 'keyword', value)}
                      placeholder="ads"
                    />
                  </div>
                  <div className="min-w-[100px] flex-1">
                    <NumberField
                      id={`biz-bucket-percent-${bucket.id}`}
                      label="Target %"
                      value={bucket.percentage}
                      onChange={(value) => updateBucket(bucket.id, 'percentage', value)}
                      min={0}
                      max={100}
                      step={1}
                    />
                  </div>
                  <IconButton
                    label={`Remove bucket ${index + 1}`}
                    variant="danger"
                    onClick={() => removeBucket(bucket.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={addBucket}
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                Add bucket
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
            <StatBox label="Total expenses" value={formatAmount(result.total)} tone="yellow" />
            <StatBox label="Expenses" value={parsedExpenses.length} tone="blue" />
            <StatBox label="Buckets" value={parsedBuckets.length} tone="mint" />
            <StatBox
              label="Unallocated"
              value={formatAmount(result.unallocated)}
              tone={result.unallocated > 0 ? 'coral' : 'mint'}
            />
          </StatRow>

          {result.warnings.length > 0 && (
            <ResultBlock label="Notes" tone="coral">
              {result.warnings.join('\n')}
            </ResultBlock>
          )}

          <div className="min-w-0">
            <div className="label">Per-category totals</div>
            <div className="flex flex-col gap-3">
              {result.bucketTotals.map((bucket) => (
                <div key={bucket.bucketId} className="min-w-0 border-2 border-ink bg-card p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-bold">{bucket.name}</span>
                    <span className="font-mono text-xs text-ink-600">
                      {bucket.count} expense{bucket.count === 1 ? '' : 's'} · target{' '}
                      {formatPercent(bucket.targetPercent)}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    {formatAmount(bucket.total)}{' '}
                    <span className="text-xs font-normal text-ink-600">
                      ({formatPercent(bucket.actualPercent)} of total)
                    </span>
                  </div>
                  <div className="mt-2">
                    <Meter
                      value={bucket.actualPercent}
                      label={`${bucket.name} share of total expenses`}
                      tone={Math.abs(bucket.variance) <= 5 ? 'mint' : 'coral'}
                    />
                  </div>
                  <p className="mt-1 text-xs text-ink-600">
                    {bucket.variance >= 0 ? '+' : ''}
                    {formatPercent(bucket.variance)} against target
                  </p>
                </div>
              ))}
            </div>
          </div>

          {mode === 'rule' && result.unallocated > 0 && (
            <ResultBlock label="Unallocated expenses" tone="coral">
              {parsedExpenses
                .filter((expense) => {
                  const allocation = result.allocations.find(
                    (entry) => entry.expenseId === expense.id,
                  )
                  return allocation?.bucketId === UNALLOCATED_BUCKET
                })
                .map((expense) => `${expense.description} — ${formatAmount(expense.amount)}`)
                .join('\n')}
            </ResultBlock>
          )}

          <ResultBlock label="Summary" tone="mint">
            {report}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy summary" size="sm" />
          </div>
        </LiveRegion>
      }
    />
  )
}
