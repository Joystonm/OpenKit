import { useMemo, useState } from 'react'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import {
  formatAmount,
  formatPercent,
  splitRevenue,
  toNumber,
  type Contributor,
  type ShareMode,
} from './helpers'
import { LiveRegion, NumberField, ResultBlock, SelectField, TextField } from './ui'

interface Draft {
  id: string
  name: string
  value: string
}

const DEFAULT_CONTRIBUTORS: Draft[] = [
  { id: 'c1', name: 'Alex (co-founder)', value: '50' },
  { id: 'c2', name: 'Sam (co-founder)', value: '30' },
  { id: 'c3', name: 'Investors', value: '20' },
]

let nextId = 0
function freshId(): string {
  nextId += 1
  return `c${nextId}`
}

/**
 * Split revenue or profit between contributors by percentage, weight or an
 * even split, with the rounding remainder assigned to one named person.
 */
export default function RevenueShareCalculatorTool({ tool }: ToolComponentProps) {
  void tool

  const [total, setTotal] = useState('25000')
  const [mode, setMode] = useState<ShareMode>('percentage')
  const [remainderIndex, setRemainderIndex] = useState('0')
  const [drafts, setDrafts] = useState<Draft[]>(DEFAULT_CONTRIBUTORS)

  const contributors: Contributor[] = useMemo(
    () =>
      drafts.map((draft) => ({
        id: draft.id,
        name: draft.name.trim() || 'Unnamed',
        value: toNumber(draft.value, 0),
      })),
    [drafts],
  )

  const result = useMemo(
    () => splitRevenue(toNumber(total, 0), contributors, mode, toNumber(remainderIndex, 0)),
    [total, contributors, mode, remainderIndex],
  )

  const update = (id: string, key: keyof Draft, value: string) => {
    setDrafts((current) =>
      current.map((draft) => (draft.id === id ? { ...draft, [key]: value } : draft)),
    )
  }

  const addContributor = () => {
    setDrafts((current) => [
      ...current,
      { id: freshId(), name: `Contributor ${current.length + 1}`, value: '0' },
    ])
  }

  const removeContributor = (id: string) => {
    setDrafts((current) => (current.length <= 1 ? current : current.filter((draft) => draft.id !== id)))
  }

  const reset = () => {
    setTotal('25000')
    setMode('percentage')
    setRemainderIndex('0')
    setDrafts(DEFAULT_CONTRIBUTORS)
  }

  const report = [
    `Total: ${formatAmount(result.totalCents / 100)}`,
    ...result.allocations.map(
      (allocation) =>
        `${allocation.name} — ${formatAmount(allocation.amount)} (${formatPercent(allocation.effectivePercent)})`,
    ),
    `Rounding remainder: ${result.remainderCents} cent(s)${
      result.remainderRecipient ? ` assigned to ${result.remainderRecipient}` : ''
    }`,
  ].join('\n')

  return (
    <ToolShell
      inputTitle="Split"
      outputTitle="Allocation"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumberField
              id="biz-share-total"
              label="Amount to split"
              value={total}
              onChange={setTotal}
              min={0}
              step={100}
              hint="Revenue or profit, in dollars."
            />
            <SelectField
              id="biz-share-mode"
              label="Split method"
              value={mode}
              onChange={(value) => setMode(value as ShareMode)}
              options={[
                { value: 'percentage', label: 'Percentage' },
                { value: 'weight', label: 'Weight' },
                { value: 'equal', label: 'Equal split' },
              ]}
              hint={
                mode === 'percentage'
                  ? 'Each value is a percentage of the total.'
                  : mode === 'weight'
                    ? 'Values are relative weights, normalised to the total.'
                    : 'Everyone receives the same amount.'
              }
            />
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <div className="font-display text-xs font-bold uppercase tracking-wider">Contributors</div>
            <div className="mt-3 flex flex-col gap-3">
              {drafts.map((draft, index) => (
                <div key={draft.id} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[140px] flex-1">
                    <TextField
                      id={`biz-share-name-${draft.id}`}
                      label={`Contributor ${index + 1} name`}
                      value={draft.name}
                      onChange={(value) => update(draft.id, 'name', value)}
                    />
                  </div>
                  {mode !== 'equal' && (
                    <div className="min-w-[110px] flex-1">
                      <NumberField
                        id={`biz-share-value-${draft.id}`}
                        label={mode === 'percentage' ? 'Percent' : 'Weight'}
                        value={draft.value}
                        onChange={(value) => update(draft.id, 'value', value)}
                        min={0}
                        step={1}
                      />
                    </div>
                  )}
                  <IconButton
                    label={`Remove contributor ${index + 1}`}
                    variant="danger"
                    onClick={() => removeContributor(draft.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={addContributor}
                icon={<Plus className="h-4 w-4" aria-hidden />}
              >
                Add contributor
              </Button>
            </div>
          </div>

          <SelectField
            id="biz-share-remainder"
            label="Rounding remainder goes to"
            value={remainderIndex}
            onChange={setRemainderIndex}
            options={contributors.map((contributor, index) => ({
              value: String(index),
              label: contributor.name,
            }))}
            hint="Leftover cents from rounding are handed to this person, so the split always adds back to the total."
          />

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
            <StatBox label="Total" value={formatAmount(result.totalCents / 100)} tone="yellow" />
            <StatBox label="Contributors" value={result.allocations.length} tone="blue" />
            <StatBox
              label="Remainder"
              value={`${result.remainderCents}¢`}
              tone={result.remainderCents > 0 ? 'coral' : 'mint'}
              hint={result.remainderRecipient ?? 'none'}
            />
            <StatBox
              label="Allocated"
              value={formatAmount(
                result.allocations.reduce((sum, allocation) => sum + allocation.amount, 0),
              )}
              tone="mint"
            />
          </StatRow>

          {result.warning && <ResultBlock label="Note" tone="coral">{result.warning}</ResultBlock>}

          <div className="min-w-0">
            <div className="label">Allocation</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-2 border-ink bg-ink px-2 py-1 text-left font-display text-xs uppercase tracking-wide text-paper">
                      Contributor
                    </th>
                    <th className="border-2 border-ink bg-ink px-2 py-1 text-right font-display text-xs uppercase tracking-wide text-paper">
                      Share
                    </th>
                    <th className="border-2 border-ink bg-ink px-2 py-1 text-right font-display text-xs uppercase tracking-wide text-paper">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.allocations.map((allocation) => (
                    <tr key={allocation.id}>
                      <td className="border-2 border-ink px-2 py-1">
                        {allocation.name}
                        {allocation.cents !== Math.floor(allocation.exact * 100) && (
                          <span className="ml-1 text-xs text-ink-600">(includes remainder)</span>
                        )}
                      </td>
                      <td className="border-2 border-ink px-2 py-1 text-right font-mono">
                        {formatPercent(allocation.effectivePercent)}
                      </td>
                      <td className="border-2 border-ink px-2 py-1 text-right font-mono">
                        {formatAmount(allocation.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <th className="border-2 border-ink bg-accent-mint px-2 py-1 text-left font-display text-xs uppercase tracking-wide">
                      Total
                    </th>
                    <td className="border-2 border-ink bg-accent-mint px-2 py-1 text-right font-mono">100%</td>
                    <td className="border-2 border-ink bg-accent-mint px-2 py-1 text-right font-mono">
                      {formatAmount(result.totalCents / 100)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <ResultBlock label="Plain-text split" tone="mint">
            {report}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy split" size="sm" />
          </div>
        </LiveRegion>
      }
    />
  )
}
