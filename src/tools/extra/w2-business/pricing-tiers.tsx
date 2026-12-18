import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import {
  compareTiers,
  formatAmount,
  parseLimits,
  toNumber,
  type PricingTier,
} from './helpers'
import { LiveRegion, NumberField, ResultBlock, Tag, TextAreaField, TextField } from './ui'

interface TierDraft {
  name: string
  price: string
  features: string
  limits: string
}

const DEFAULT_TIERS: TierDraft[] = [
  {
    name: 'Starter',
    price: '19',
    features: '1 project\n5 GB storage\nEmail support',
    limits: 'Seats: 1\nProjects: 3\nAPI calls / month: 1,000',
  },
  {
    name: 'Team',
    price: '49',
    features: 'Unlimited projects\n100 GB storage\nEmail support\nCustom reports',
    limits: 'Seats: 10\nProjects: Unlimited\nAPI calls / month: 50,000',
  },
  {
    name: 'Business',
    price: '129',
    features: 'Unlimited projects\n1 TB storage\nPriority support\nCustom reports\nAudit log\nSSO',
    limits: 'Seats: 50\nProjects: Unlimited\nAPI calls / month: 500,000',
  },
]

function toTier(draft: TierDraft): PricingTier {
  return {
    name: draft.name.trim() || 'Untitled tier',
    price: toNumber(draft.price, 0),
    features: draft.features
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    limits: parseLimits(draft.limits),
  }
}

/**
 * Compare three pricing tiers side by side and highlight what each tier
 * uniquely offers.
 */
export default function PricingTierComparatorTool({ tool }: ToolComponentProps) {
  void tool

  const [drafts, setDrafts] = useState<TierDraft[]>(DEFAULT_TIERS)

  const tiers = useMemo(() => drafts.map(toTier), [drafts])
  const comparison = useMemo(() => compareTiers(tiers), [tiers])

  const update = (index: number, key: keyof TierDraft, value: string) => {
    setDrafts((current) =>
      current.map((draft, position) =>
        position === index ? { ...draft, [key]: value } : draft,
      ),
    )
  }

  const reset = () => setDrafts(DEFAULT_TIERS)

  const table = useMemo(() => {
    const lines: string[] = []
    lines.push(`| | ${tiers.map((tier) => tier.name).join(' | ')} |`)
    lines.push(`| --- | ${tiers.map(() => '---').join(' | ')} |`)
    lines.push(
      `| Price | ${tiers
        .map((tier) => formatAmount(tier.price))
        .join(' | ')} |`,
    )
    comparison.rows.forEach((row) => {
      const cells = tiers.map((_, index) => {
        if (row.kind === 'feature') {
          if (!row.present[index]) return '—'
          return row.uniqueTo === index ? `${row.label} ★` : row.label
        }
        return row.values[index]
      })
      lines.push(`| ${row.kind === 'feature' ? 'Feature' : 'Limit'}: ${row.label} | ${cells.join(' | ')} |`)
    })
    return lines.join('\n')
  }, [tiers, comparison.rows])

  const summary = tiers
    .map((tier, index) => {
      const unique = comparison.uniqueByTier[index] ?? []
      const delta = comparison.priceDeltas[index] ?? 0
      const deltaText =
        index === comparison.cheapestIndex
          ? 'cheapest tier'
          : `${formatAmount(delta)} more than ${tiers[comparison.cheapestIndex]?.name ?? 'the cheapest tier'}`
      return [
        `${tier.name} — ${formatAmount(tier.price)} (${deltaText})`,
        unique.length
          ? `  Unique here: ${unique.join(', ')}`
          : '  Unique here: nothing — every feature is shared with another tier',
      ].join('\n')
    })
    .join('\n\n')

  return (
    <ToolShell
      inputTitle="Your tiers"
      outputTitle="Comparison"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          {drafts.map((draft, index) => (
            <div key={draft.name + index} className="border-2 border-ink bg-card p-3">
              <div className="font-display text-xs font-bold uppercase tracking-wider">
                Tier {index + 1}
              </div>
              <div className="mt-3 flex flex-col gap-3">
                <TextField
                  id={`biz-tier-name-${index}`}
                  label="Tier name"
                  value={draft.name}
                  onChange={(value) => update(index, 'name', value)}
                  placeholder="Team"
                />
                <NumberField
                  id={`biz-tier-price-${index}`}
                  label="Price per month"
                  value={draft.price}
                  onChange={(value) => update(index, 'price', value)}
                  min={0}
                  step={1}
                />
                <TextAreaField
                  id={`biz-tier-features-${index}`}
                  label="Features (one per line)"
                  value={draft.features}
                  onChange={(value) => update(index, 'features', value)}
                  rows={4}
                  placeholder={'1 project\n5 GB storage'}
                />
                <TextAreaField
                  id={`biz-tier-limits-${index}`}
                  label="Limits (label: value, one per line)"
                  value={draft.limits}
                  onChange={(value) => update(index, 'limits', value)}
                  rows={4}
                  placeholder={'Seats: 10\nAPI calls / month: 50,000'}
                  hint="Use 'label: value' so limits from different tiers line up."
                />
              </div>
            </div>
          ))}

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
            <StatBox label="Tiers" value={tiers.length} tone="coral" />
            <StatBox label="Features compared" value={comparison.rows.filter((r) => r.kind === 'feature').length} tone="yellow" />
            <StatBox label="Limits compared" value={comparison.rows.filter((r) => r.kind === 'limit').length} tone="blue" />
            <StatBox
              label="Cheapest"
              value={tiers[comparison.cheapestIndex]?.name ?? '—'}
              tone="mint"
              hint={formatAmount(comparison.cheapestPrice)}
            />
          </StatRow>

          <div className="min-w-0">
            <div className="label">Side by side</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="w-40 border-2 border-ink bg-ink px-2 py-1 text-left font-display text-xs uppercase tracking-wide text-paper">
                      &nbsp;
                    </th>
                    {tiers.map((tier, index) => (
                      <th
                        key={tier.name + index}
                        className="border-2 border-ink bg-accent-coral px-2 py-1 text-left font-display text-xs uppercase tracking-wide"
                      >
                        {tier.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="border-2 border-ink bg-accent-yellow px-2 py-1 text-left font-display text-xs uppercase tracking-wide">
                      Price
                    </th>
                    {tiers.map((tier, index) => (
                      <td key={tier.name + index} className="border-2 border-ink px-2 py-1 font-mono">
                        {formatAmount(tier.price)}
                        {index === comparison.cheapestIndex ? (
                          <span className="ml-1 text-xs text-ink-600">(base)</span>
                        ) : (
                          <span className="ml-1 text-xs text-ink-600">
                            (+{formatAmount(comparison.priceDeltas[index])})
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  {comparison.rows.map((row) => (
                    <tr key={`${row.kind}-${row.label}`}>
                      <th className="border-2 border-ink bg-accent-yellow px-2 py-1 text-left font-display text-xs uppercase tracking-wide">
                        {row.kind === 'feature' ? 'Feature' : 'Limit'}
                        <span className="mt-0.5 block font-mono text-[10px] font-normal normal-case text-ink-600">
                          {row.label}
                        </span>
                      </th>
                      {tiers.map((tier, index) => {
                        const isUnique = row.uniqueTo === index
                        return (
                          <td
                            key={tier.name + index}
                            className={`border-2 border-ink px-2 py-1 ${isUnique ? 'bg-accent-mint/50' : ''}`}
                          >
                            {row.kind === 'feature' ? (
                              row.present[index] ? (
                                <span>
                                  <span aria-hidden>✓</span>
                                  <span className="sr-only">included</span>
                                  {isUnique && (
                                    <span className="ml-1 text-xs font-bold uppercase">unique</span>
                                  )}
                                </span>
                              ) : (
                                <span aria-hidden className="text-ink-400">
                                  —
                                </span>
                              )
                            ) : (
                              <span className="font-mono">{row.values[index]}</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="min-w-0">
            <div className="label">What each tier uniquely offers</div>
            <ul className="flex flex-col gap-2">
              {tiers.map((tier, index) => {
                const unique = comparison.uniqueByTier[index] ?? []
                return (
                  <li key={tier.name + index} className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold">{tier.name}</span>
                      {unique.length === 0 ? (
                        <Tag tone="coral">no exclusive features</Tag>
                      ) : (
                        unique.map((feature) => (
                          <Tag key={feature} tone="mint">
                            {feature}
                          </Tag>
                        ))
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <ResultBlock label="Tier notes" tone="mint">
            {summary}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={table} label="Copy table as Markdown" size="sm" />
            <CopyButton value={summary} label="Copy tier notes" size="sm" />
          </div>
        </LiveRegion>
      }
    />
  )
}
