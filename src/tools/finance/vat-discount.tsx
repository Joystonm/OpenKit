import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, Note, Select, Steps, fmt, pct, toNum } from './ui'

const RATE_OPTIONS = [
  { value: '5', label: '5%' },
  { value: '7', label: '7%' },
  { value: '10', label: '10%' },
  { value: '12', label: '12%' },
  { value: '15', label: '15%' },
  { value: '19', label: '19%' },
  { value: '20', label: '20%' },
  { value: '21', label: '21%' },
  { value: '25', label: '25%' },
  { value: 'custom', label: 'Custom rate…' },
]

interface CalcResult {
  error: string | null
  net: number
  vat: number
  gross: number
  rateValue: number
  finalPrice: number
  totalSaving: number
  savingPercent: number
  afterDiscount: number
  steps: string[]
  summary: string
}

const fail = (error: string): CalcResult => ({
  error,
  net: 0,
  vat: 0,
  gross: 0,
  rateValue: 0,
  finalPrice: 0,
  totalSaving: 0,
  savingPercent: 0,
  afterDiscount: 0,
  steps: [],
  summary: '',
})

/**
 * VAT and discount calculators.
 *
 * Both tools share this file because they are the same shape — a number, a
 * percentage and a toggle — and the component branches on `tool.id`.
 */
export default function VatDiscountTool({ tool }: ToolComponentProps) {
  const [amount, setAmount] = useState('100')
  const [rate, setRate] = useState('20')
  const [customRate, setCustomRate] = useState('20')
  const [mode, setMode] = useState('exclusive')
  const [discount, setDiscount] = useState('15')
  const [coupon, setCoupon] = useState('10')
  const [flat, setFlat] = useState('')

  const isVat = tool.id === 'vat-calculator'

  const result = useMemo<CalcResult>(() => {
    const value = toNum(amount)
    if (!Number.isFinite(value)) return fail('Enter an amount.')
    if (value < 0) return fail('The amount cannot be negative.')

    if (isVat) {
      const rateValue = rate === 'custom' ? toNum(customRate) : Number(rate)
      if (!Number.isFinite(rateValue)) return fail('Enter a valid VAT rate.')
      if (rateValue < 0 || rateValue > 100) return fail('The VAT rate must be between 0% and 100%.')

      const inclusive = mode === 'inclusive'
      const net = inclusive ? value / (1 + rateValue / 100) : value
      const vat = inclusive ? value - net : value * (rateValue / 100)
      const gross = net + vat

      const steps = inclusive
        ? [
            `Gross amount = ${fmt(value)} (VAT already included)`,
            `Net amount = Gross ÷ (1 + rate) = ${fmt(value)} ÷ (1 + ${pct(rateValue)}) = ${fmt(net)}`,
            `VAT = Gross − Net = ${fmt(value)} − ${fmt(net)} = ${fmt(vat)}`,
          ]
        : [
            `Net amount = ${fmt(value)} (VAT not included)`,
            `VAT = Net × rate = ${fmt(value)} × ${pct(rateValue)} = ${fmt(vat)}`,
            `Gross amount = Net + VAT = ${fmt(value)} + ${fmt(vat)} = ${fmt(gross)}`,
          ]

      return {
        error: null,
        net,
        vat,
        gross,
        rateValue,
        finalPrice: gross,
        totalSaving: vat,
        savingPercent: rateValue,
        afterDiscount: 0,
        steps,
        summary: [`Net: ${fmt(net)}`, `VAT (${pct(rateValue)}): ${fmt(vat)}`, `Gross: ${fmt(gross)}`].join('\n'),
      }
    }

    const discountValue = toNum(discount)
    if (!Number.isFinite(discountValue)) return fail('Enter a discount percentage.')
    if (discountValue < 0 || discountValue > 100) return fail('The discount must be between 0% and 100%.')
    const couponValue = coupon.trim() === '' ? 0 : toNum(coupon)
    if (!Number.isFinite(couponValue)) return fail('Enter a valid coupon percentage.')
    if (couponValue < 0 || couponValue > 100) return fail('The coupon must be between 0% and 100%.')
    const flatValue = flat.trim() === '' ? 0 : toNum(flat)
    if (!Number.isFinite(flatValue)) return fail('Enter a valid flat amount.')
    if (flatValue < 0) return fail('The flat amount cannot be negative.')

    const afterDiscount = value * (1 - discountValue / 100)
    const afterCoupon = afterDiscount * (1 - couponValue / 100)
    const finalPrice = Math.max(0, afterCoupon - flatValue)
    const totalSaving = value - finalPrice
    const savingPercent = value > 0 ? (totalSaving / value) * 100 : 0

    const steps = [
      `After the ${pct(discountValue)} discount = ${fmt(value)} × (1 − ${pct(discountValue)}) = ${fmt(afterDiscount)}`,
      couponValue > 0
        ? `After the ${pct(couponValue)} coupon = ${fmt(afterDiscount)} × (1 − ${pct(couponValue)}) = ${fmt(afterCoupon)}`
        : 'No coupon applied.',
      flatValue > 0
        ? `After the flat reduction = ${fmt(afterCoupon)} − ${fmt(flatValue)} = ${fmt(finalPrice)}`
        : 'No flat reduction applied.',
      `Total saving = ${fmt(value)} − ${fmt(finalPrice)} = ${fmt(totalSaving)} (${pct(savingPercent)} of the original price)`,
    ]

    return {
      error: null,
      net: value,
      vat: 0,
      gross: finalPrice,
      rateValue: 0,
      finalPrice,
      totalSaving,
      savingPercent,
      afterDiscount,
      steps,
      summary: [
        `Original price: ${fmt(value)}`,
        `Final price: ${fmt(finalPrice)}`,
        `Total saving: ${fmt(totalSaving)} (${pct(savingPercent)})`,
      ].join('\n'),
    }
  }, [amount, rate, customRate, mode, discount, coupon, flat, isVat])

  if (result.error) {
    return (
      <ToolShell
        inputTitle="Input"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Amount" value={amount} onChange={setAmount} type="number" step="any" />
            <Button onClick={() => setAmount('100')}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  if (isVat) {
    return (
      <ToolShell
        inputTitle="Amount and rate"
        outputTitle={tool.name}
        input={
          <>
            <Field label="Amount" value={amount} onChange={setAmount} type="number" step="any" />
            <Select label="VAT rate" value={rate} onChange={setRate} options={RATE_OPTIONS} />
            {rate === 'custom' && (
              <Field label="Custom VAT rate (%)" value={customRate} onChange={setCustomRate} type="number" step="any" />
            )}
            <Select
              label="Does the amount include VAT?"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'exclusive', label: 'No — VAT is added on top (exclusive)' },
                { value: 'inclusive', label: 'Yes — VAT is already inside (inclusive)' },
              ]}
            />
            <Button
              onClick={() => {
                setAmount('100')
                setRate('20')
                setCustomRate('20')
                setMode('exclusive')
              }}
            >
              Reset
            </Button>
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Net (before VAT)" value={fmt(result.net)} tone="yellow" />
              <StatBox label="VAT" value={fmt(result.vat)} tone="coral" hint={`at ${pct(result.rateValue)}`} />
              <StatBox label="Gross (with VAT)" value={fmt(result.gross)} tone="mint" />
            </StatRow>

            <Steps title="How this was calculated" items={result.steps} />

            <Note tone="blue">
              VAT rates, registration thresholds and exemptions differ between countries and between categories of goods
              and services. This calculator only does the arithmetic — it does not tell you whether VAT applies.
            </Note>

            <CopyButton value={result.summary} label="Copy summary" />
          </>
        }
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Price and discounts"
      outputTitle={tool.name}
      input={
        <>
          <Field label="Original price" value={amount} onChange={setAmount} type="number" step="any" />
          <Field label="Discount (%)" value={discount} onChange={setDiscount} type="number" step="any" />
          <Field
            label="Extra coupon discount (%) — optional"
            value={coupon}
            onChange={setCoupon}
            type="number"
            step="any"
            hint="Applied after the main discount."
          />
          <Field
            label="Flat amount off — optional"
            value={flat}
            onChange={setFlat}
            type="number"
            step="any"
            hint="Taken off the price at the very end."
          />
          <Button
            onClick={() => {
              setAmount('100')
              setDiscount('15')
              setCoupon('10')
              setFlat('')
            }}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Final price" value={fmt(result.finalPrice)} tone="mint" />
            <StatBox label="Total saving" value={fmt(result.totalSaving)} tone="yellow" />
            <StatBox label="Saving %" value={pct(result.savingPercent)} tone="coral" />
          </StatRow>

          <Steps title="How this was calculated" items={result.steps} />

          <Note tone="blue">
            Discounts are applied one after another, not added together: a 15% discount followed by a 10% coupon gives a
            23.5% overall saving, not 25%. Change the order of the fields if a shop applies them differently.
          </Note>

          <CopyButton value={result.summary} label="Copy summary" />
        </>
      }
    />
  )
}
