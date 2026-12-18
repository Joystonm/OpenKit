import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { X } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { InlineField, Note, Steps, fmt, pct, toNum } from './ui'

interface Row {
  id: string
  name: string
  amount: string
}

let rowCounter = 0
const nextId = () => `row-${(rowCounter += 1)}`

const DEFAULT_ASSETS: Row[] = [
  { id: 'a1', name: 'Cash and savings', amount: '12000' },
  { id: 'a2', name: 'Investments', amount: '45000' },
  { id: 'a3', name: 'Property', amount: '320000' },
  { id: 'a4', name: 'Vehicle', amount: '15000' },
  { id: 'a5', name: 'Other assets', amount: '0' },
]

const DEFAULT_LIABILITIES: Row[] = [
  { id: 'l1', name: 'Mortgage', amount: '210000' },
  { id: 'l2', name: 'Car loan', amount: '8000' },
  { id: 'l3', name: 'Credit cards', amount: '2500' },
  { id: 'l4', name: 'Student loans', amount: '0' },
  { id: 'l5', name: 'Other liabilities', amount: '0' },
]

/**
 * Net worth calculator.
 *
 * Two editable lists — what you own and what you owe — with a breakdown of
 * how each category contributes.
 */
export default function NetWorthCalculator({ tool }: ToolComponentProps) {
  const [assets, setAssets] = useState<Row[]>(DEFAULT_ASSETS)
  const [liabilities, setLiabilities] = useState<Row[]>(DEFAULT_LIABILITIES)

  const result = useMemo(() => {
    const parseRows = (rows: Row[], label: string) => {
      const parsed = rows.map((row) => ({ name: row.name, amount: toNum(row.amount) }))
      const bad = parsed.find((item) => !Number.isFinite(item.amount))
      if (bad) return { ok: false as const, error: `Enter a valid amount for "${bad.name || label}".` }
      if (parsed.some((item) => item.amount < 0)) return { ok: false as const, error: 'Amounts cannot be negative.' }
      return { ok: true as const, error: null, rows: parsed }
    }

    const assetResult = parseRows(assets, 'asset')
    if (!assetResult.ok) return { ok: false as const, error: assetResult.error }
    const liabilityResult = parseRows(liabilities, 'liability')
    if (!liabilityResult.ok) return { ok: false as const, error: liabilityResult.error }

    const totalAssets = assetResult.rows.reduce((sum, row) => sum + row.amount, 0)
    const totalLiabilities = liabilityResult.rows.reduce((sum, row) => sum + row.amount, 0)
    const netWorth = totalAssets - totalLiabilities
    const debtRatio = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : 0

    const steps = [
      `Total assets = ${assetResult.rows.map((row) => fmt(row.amount)).join(' + ')} = ${fmt(totalAssets)}`,
      `Total liabilities = ${liabilityResult.rows.map((row) => fmt(row.amount)).join(' + ')} = ${fmt(totalLiabilities)}`,
      `Net worth = Total assets − Total liabilities = ${fmt(totalAssets)} − ${fmt(totalLiabilities)} = ${fmt(netWorth)}`,
      `Debt as a share of assets = ${fmt(totalLiabilities)} ÷ ${fmt(totalAssets)} × 100 = ${pct(debtRatio)}`,
    ]

    const summary = [
      `Total assets: ${fmt(totalAssets)}`,
      `Total liabilities: ${fmt(totalLiabilities)}`,
      `Net worth: ${fmt(netWorth)}`,
      `Debt as a share of assets: ${pct(debtRatio)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      totalAssets,
      totalLiabilities,
      netWorth,
      debtRatio,
      assetRows: assetResult.rows,
      liabilityRows: liabilityResult.rows,
      steps,
      summary,
    }
  }, [assets, liabilities])

  const updateRow = (
    list: 'assets' | 'liabilities',
    id: string,
    key: 'name' | 'amount',
    value: string,
  ) => {
    const setter = list === 'assets' ? setAssets : setLiabilities
    setter((current) => current.map((row) => (row.id === id ? { ...row, [key]: value } : row)))
  }

  const addRow = (list: 'assets' | 'liabilities') => {
    const setter = list === 'assets' ? setAssets : setLiabilities
    setter((current) => [...current, { id: nextId(), name: list === 'assets' ? 'New asset' : 'New liability', amount: '0' }])
  }

  const removeRow = (list: 'assets' | 'liabilities', id: string) => {
    const setter = list === 'assets' ? setAssets : setLiabilities
    setter((current) => current.filter((row) => row.id !== id))
  }

  const reset = () => {
    setAssets(DEFAULT_ASSETS)
    setLiabilities(DEFAULT_LIABILITIES)
  }

  const renderList = (list: 'assets' | 'liabilities', title: string, rows: Row[], total: number) => (
    <div className="min-w-0">
      <h3 className="font-display text-sm font-bold">{title}</h3>
      <div className="mt-2 min-w-0 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                Item
              </th>
              <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                Value
              </th>
              <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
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
                    label={`Value of ${row.name || `item ${index + 1}`}`}
                    value={row.amount}
                    onChange={(value) => updateRow(list, row.id, 'amount', value)}
                    type="number"
                    placeholder="0"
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
            <tr>
              <td className="border-2 border-ink bg-paper px-2 py-1.5 font-display text-xs font-bold uppercase tracking-wide">
                Total
              </td>
              <td className="border-2 border-ink bg-paper px-2 py-1.5 font-mono text-[13px] font-bold">{fmt(total)}</td>
              <td className="border-2 border-ink bg-paper" />
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-2">
        <Button variant="secondary" size="sm" onClick={() => addRow(list)}>
          Add {list === 'assets' ? 'asset' : 'liability'}
        </Button>
      </div>
    </div>
  )

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Assets and liabilities"
        outputTitle={tool.name}
        input={
          <>
            <p className="hint">
              Fix the highlighted amount in the asset or liability list, then the net worth will be calculated again.
            </p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Assets and liabilities"
      outputTitle={tool.name}
      input={
        <>
          {renderList('assets', 'Assets', assets, result.totalAssets)}
          {renderList('liabilities', 'Liabilities', liabilities, result.totalLiabilities)}
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Total assets" value={fmt(result.totalAssets)} tone="mint" />
            <StatBox label="Total liabilities" value={fmt(result.totalLiabilities)} tone="coral" />
            <StatBox label="Net worth" value={fmt(result.netWorth)} tone="yellow" />
            <StatBox label="Debt share of assets" value={pct(result.debtRatio)} tone="blue" />
          </StatRow>

          <div className="min-w-0 border-2 border-ink bg-card p-3">
            <h3 className="font-display text-sm font-bold">Breakdown</h3>
            <p className="mt-1 text-[13px] text-ink-600">Assets</p>
            {result.assetRows.map((row) => (
              <div key={row.name} className="mt-1">
                <div className="flex justify-between gap-2 font-mono text-[12px]">
                  <span className="truncate">{row.name || 'Asset'}</span>
                  <span>
                    {fmt(row.amount)} ({pct(result.totalAssets > 0 ? (row.amount / result.totalAssets) * 100 : 0, 1)})
                  </span>
                </div>
                <div className="mt-0.5 h-3 w-full border-2 border-ink bg-paper">
                  <div
                    className="h-full bg-accent-mint"
                    style={{ width: `${result.totalAssets > 0 ? (row.amount / result.totalAssets) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}

            <p className="mt-3 text-[13px] text-ink-600">Liabilities</p>
            {result.liabilityRows.map((row) => (
              <div key={row.name} className="mt-1">
                <div className="flex justify-between gap-2 font-mono text-[12px]">
                  <span className="truncate">{row.name || 'Liability'}</span>
                  <span>
                    {fmt(row.amount)} (
                    {pct(result.totalLiabilities > 0 ? (row.amount / result.totalLiabilities) * 100 : 0, 1)})
                  </span>
                </div>
                <div className="mt-0.5 h-3 w-full border-2 border-ink bg-paper">
                  <div
                    className="h-full bg-accent-coral"
                    style={{
                      width: `${result.totalLiabilities > 0 ? (row.amount / result.totalLiabilities) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Net worth is a snapshot, not a score: the same person can have a high net worth and poor cash flow, or the
            reverse. Track it every few months and look at the direction of travel rather than a single figure.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
