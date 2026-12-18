import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'
import { escapeTemplate, fillTemplate, TEMPLATE_HINT } from './format-template'

type DiscountType = 'percent' | 'fixed' | 'shipping'

const DISCOUNT_OPTIONS: { value: DiscountType; label: string }[] = [
  { value: 'percent', label: 'Percentage off' },
  { value: 'fixed', label: 'Fixed amount off' },
  { value: 'shipping', label: 'Free shipping' },
]

/**
 * Generate coupon codes.
 *
 * The codes are format samples for a promotion — nothing here is registered
 * with a shop, and no code will redeem anywhere.
 */
export default function CouponCodeGeneratorTool(_props: ToolComponentProps) {
  const [campaign, setCampaign] = useState('SUMMER')
  const [pattern, setPattern] = useState('PREFIX-NNNN-NNNN')
  const [discountType, setDiscountType] = useState<DiscountType>('percent')
  const [discount, setDiscount] = useState(20)
  const [count, setCount] = useState(10)
  const [expires, setExpires] = useState('2026-12-31')
  const [seed, setSeed] = useState('')
  const [codes, setCodes] = useState<string[]>([])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const prefix = campaign.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PREFIX'
    // The campaign is user text, so it is escaped before it becomes part of the
    // template — otherwise a campaign such as "BLACK" would be read as
    // placeholders.
    const template = pattern.replace(/PREFIX/g, () => escapeTemplate(prefix))
    const next: string[] = []
    for (let i = 0; i < count; i++) {
      next.push(fillTemplate(template, rng))
    }
    setCodes(next)
  }

  const reset = () => {
    setCampaign('SUMMER')
    setPattern('PREFIX-NNNN-NNNN')
    setDiscountType('percent')
    setDiscount(20)
    setCount(10)
    setExpires('2026-12-31')
    setSeed('')
    setCodes([])
  }

  const discountLabel =
    discountType === 'percent'
      ? `${discount}% off`
      : discountType === 'fixed'
        ? `${discount.toFixed(2)} off`
        : 'Free shipping'

  const csv = [
    'code,discount_type,discount,expires,campaign',
    ...codes.map(
      (code) =>
        `"${code}","${discountType}","${discountType === 'percent' ? `${discount}%` : discountType === 'fixed' ? discount.toFixed(2) : 'n/a'}","${expires}","${campaign.trim().toUpperCase()}"`,
    ),
  ].join('\n')

  const output = codes.join('\n')

  return (
    <ToolShell
      inputTitle="Promotion"
      outputTitle="Coupon codes"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Campaign"
            htmlFor="ccg-campaign"
            value={campaign}
            onChange={setCampaign}
            placeholder="SUMMER"
            hint="Replaces the word PREFIX in the pattern. Letters and digits only."
          />

          <TextField
            label="Pattern"
            htmlFor="ccg-pattern"
            value={pattern}
            onChange={setPattern}
            placeholder="PREFIX-NNNN-NNNN"
            hint={TEMPLATE_HINT}
          />

          <SelectField
            label="Discount type"
            htmlFor="ccg-type"
            value={discountType}
            onChange={setDiscountType}
            options={DISCOUNT_OPTIONS}
          />

          {discountType !== 'shipping' && (
            <RangeField
              label={discountType === 'percent' ? 'Percentage' : 'Amount'}
              htmlFor="ccg-discount"
              min={1}
              max={discountType === 'percent' ? 90 : 500}
              value={discount}
              onChange={setDiscount}
              suffix={discountType === 'percent' ? '%' : ''}
            />
          )}

          <RangeField
            label="How many"
            htmlFor="ccg-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="ccg-expires">
              Expiry date
            </label>
            <input
              id="ccg-expires"
              type="date"
              className="input font-mono text-[13px]"
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </div>

          <TextField
            label="Seed (optional)"
            htmlFor="ccg-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="coral">
            These are <strong>sample coupon codes</strong> for a promotion you are designing. They
            are not registered with any shop and will not redeem anywhere.
          </Notice>
        </>
      }
      output={
        <>
          {codes.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create coupon codes.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {codes.map((code, index) => (
                  <li
                    key={`${index}-${code}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{code}</span>
                    <span className="chip shrink-0 bg-accent-mint font-mono text-[10px]">
                      {discountLabel}
                    </span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Codes" value={codes.length} tone="yellow" />
                <StatBox label="Offer" value={discountLabel} tone="blue" />
                <StatBox label="Expires" value={expires || '—'} tone="mint" />
                <StatBox label="Campaign" value={campaign.toUpperCase() || '—'} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy codes" size="sm" />
                <CopyButton value={csv} label="Copy CSV" size="sm" />
                <DownloadButton
                  value={csv}
                  filename="coupon-codes.csv"
                  mime="text/csv;charset=utf-8"
                  label="Download .csv"
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
