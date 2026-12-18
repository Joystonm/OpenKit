import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { DataTable, Field, InlineField, Note, Steps, fmt, pct, toCsv, toNum } from './ui'

interface Band {
  id: string
  /** Taxable income from which this rate applies. */
  from: string
  /** Percentage rate for this band. */
  rate: string
}

let bandCounter = 0
const nextId = () => `band-${(bandCounter += 1)}`

const DEFAULT_BANDS: Band[] = [
  { id: 'b1', from: '0', rate: '0' },
  { id: 'b2', from: '10000', rate: '10' },
  { id: 'b3', from: '40000', rate: '20' },
  { id: 'b4', from: '90000', rate: '30' },
  { id: 'b5', from: '160000', rate: '40' },
]

/**
 * Progressive income tax calculator.
 *
 * The bracket table is fully editable: each row is a band that starts at a
 * given taxable income, and the next row's starting amount is where it ends.
 * The default table is a generic illustration, not any jurisdiction's law.
 */
export default function TaxCalculator({ tool }: ToolComponentProps) {
  const [gross, setGross] = useState('85000')
  const [deduction, setDeduction] = useState('12000')
  const [bands, setBands] = useState<Band[]>(DEFAULT_BANDS)

  const result = useMemo(() => {
    const g = toNum(gross)
    const d = deduction.trim() === '' ? 0 : toNum(deduction)

    if (!Number.isFinite(g)) return { ok: false as const, error: 'Enter your gross income.' }
    if (g < 0) return { ok: false as const, error: 'Gross income cannot be negative.' }
    if (!Number.isFinite(d)) return { ok: false as const, error: 'Enter a valid deduction amount.' }
    if (d < 0) return { ok: false as const, error: 'The deduction cannot be negative.' }
    if (bands.length === 0) return { ok: false as const, error: 'Add at least one tax band.' }

    const clean: { from: number; rate: number }[] = []
    for (let index = 0; index < bands.length; index += 1) {
      const band = bands[index]
      const from = toNum(band.from)
      const rate = toNum(band.rate)
      if (!Number.isFinite(from)) return { ok: false as const, error: `Band ${index + 1} needs a starting amount.` }
      if (from < 0) return { ok: false as const, error: `Band ${index + 1} cannot start below zero.` }
      if (!Number.isFinite(rate)) return { ok: false as const, error: `Band ${index + 1} needs a rate percentage.` }
      if (rate < 0 || rate > 100) return { ok: false as const, error: `Band ${index + 1} has a rate outside 0–100%.` }
      clean.push({ from, rate })
    }

    for (let i = 1; i < clean.length; i += 1) {
      if (clean[i].from <= clean[i - 1].from) {
        return { ok: false as const, error: `Band ${i + 1} must start above band ${i}. The starting amounts have to increase.` }
      }
    }

    const taxable = Math.max(0, g - d)
    const rows: (string | number)[][] = []
    let tax = 0
    let marginalRate = 0

    clean.forEach((band, index) => {
      const lower = band.from
      const upper = index < clean.length - 1 ? clean[index + 1].from : Number.POSITIVE_INFINITY
      const amount = Math.max(0, Math.min(taxable, upper) - lower)
      const bandTax = (amount * band.rate) / 100
      tax += bandTax
      if (taxable >= lower) marginalRate = band.rate
      rows.push([
        index < clean.length - 1 ? `${fmt(lower)} – ${fmt(upper)}` : `${fmt(lower)} and above`,
        fmt(amount),
        pct(band.rate),
        fmt(bandTax),
      ])
    })

    const effectiveRate = g > 0 ? (tax / g) * 100 : 0
    const marginalOnTaxable = taxable > 0 ? marginalRate : 0
    const net = g - tax

    const steps = [
      `Taxable income = Gross income − Deduction = ${fmt(g)} − ${fmt(d)} = ${fmt(taxable)}`,
      ...clean.map((band, index) => {
        const upper = index < clean.length - 1 ? clean[index + 1].from : Number.POSITIVE_INFINITY
        const amount = Math.max(0, Math.min(taxable, upper) - band.from)
        return `Band ${index + 1}: (${fmt(Math.min(taxable, upper))} − ${fmt(band.from)}) × ${pct(band.rate)} = ${fmt(amount * band.rate / 100)}`
      }),
      `Total tax = ${fmt(tax)}`,
      `Effective rate = Tax ÷ Gross income × 100 = ${fmt(tax)} ÷ ${fmt(g)} × 100 = ${pct(effectiveRate)}`,
      `Marginal rate = ${pct(marginalOnTaxable)} (the rate applied to the last pound you earn)`,
    ]

    const summary = [
      `Gross income: ${fmt(g)}`,
      `Deduction: ${fmt(d)}`,
      `Taxable income: ${fmt(taxable)}`,
      `Tax: ${fmt(tax)}`,
      `Effective rate: ${pct(effectiveRate)}`,
      `Marginal rate: ${pct(marginalOnTaxable)}`,
      `Income after this tax: ${fmt(net)}`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      taxable,
      tax,
      effectiveRate,
      marginalOnTaxable,
      net,
      rows,
      steps,
      summary,
    }
  }, [gross, deduction, bands])

  const updateBand = (id: string, key: 'from' | 'rate', value: string) => {
    setBands((current) => current.map((band) => (band.id === id ? { ...band, [key]: value } : band)))
  }

  const addBand = () => {
    const last = bands[bands.length - 1]
    setBands((current) => [
      ...current,
      { id: nextId(), from: '', rate: last ? last.rate : '0' },
    ])
  }

  const removeBand = (id: string) => {
    setBands((current) => current.filter((band) => band.id !== id))
  }

  const reset = () => {
    setGross('85000')
    setDeduction('12000')
    setBands(DEFAULT_BANDS)
  }

  return (
    <ToolShell
      inputTitle="Income and bands"
      outputTitle={tool.name}
      input={
        <>
          <Field label="Gross income" value={gross} onChange={setGross} type="number" step="any" />
          <Field
            label="Deduction or allowance"
            value={deduction}
            onChange={setDeduction}
            type="number"
            step="any"
            hint="Subtracted from gross income before the bands are applied."
          />

          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold">Tax bands</h3>
            <p className="hint mt-1">
              Each band starts at a taxable income; the next band starts where the previous one ends. The top band runs
              to the end.
            </p>
            <div className="mt-2 min-w-0 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      Band
                    </th>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      From (taxable income)
                    </th>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      Rate %
                    </th>
                    <th className="border-2 border-ink bg-paper px-2 py-1.5 text-left font-display text-[11px] font-bold uppercase tracking-wide">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bands.map((band, index) => (
                    <tr key={band.id}>
                      <td className="border-2 border-ink bg-card px-2 py-1.5 font-mono text-[13px]">{index + 1}</td>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <InlineField
                          label={`Starting taxable income for band ${index + 1}`}
                          value={band.from}
                          onChange={(value) => updateBand(band.id, 'from', value)}
                          type="number"
                          placeholder="0"
                        />
                      </td>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <InlineField
                          label={`Rate percentage for band ${index + 1}`}
                          value={band.rate}
                          onChange={(value) => updateBand(band.id, 'rate', value)}
                          type="number"
                          placeholder="0"
                        />
                      </td>
                      <td className="border-2 border-ink bg-card px-2 py-1.5">
                        <IconButton
                          label={`Remove band ${index + 1}`}
                          variant="danger"
                          onClick={() => removeBand(band.id)}
                          disabled={bands.length <= 1}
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
              <Button variant="secondary" size="sm" onClick={addBand}>
                Add band
              </Button>
              <Button size="sm" onClick={reset}>
                Reset
              </Button>
            </div>
          </div>
        </>
      }
      output={
        !result.ok ? (
          <ErrorState message={result.error} />
        ) : (
          <>
            <StatRow>
              <StatBox label="Taxable income" value={fmt(result.taxable)} />
              <StatBox label="Tax" value={fmt(result.tax)} tone="coral" />
              <StatBox label="Effective rate" value={pct(result.effectiveRate)} tone="yellow" />
              <StatBox label="Marginal rate" value={pct(result.marginalOnTaxable)} tone="blue" />
            </StatRow>

            <DataTable
              head={['Band', 'Income in band', 'Rate', 'Tax']}
              rows={result.rows}
              align={['left', 'right', 'right', 'right']}
            />

            <Steps title="How this was calculated" items={result.steps} />

            <Note tone="coral">
              The default bands are an illustrative, generic structure — they are not the tax rates of any particular
              country, region or authority. Replace them with the bands that apply to you for a real figure, and remember
              that many systems also deduct national insurance, social security or similar separate contributions that
              this calculator does not model.
            </Note>

            <div className="flex flex-wrap gap-2">
              <CopyButton value={result.summary} label="Copy summary" />
              <DownloadButton
                value={toCsv(['Band', 'Income in band', 'Rate', 'Tax'], result.rows)}
                filename="tax-bands.csv"
                mime="text/csv;charset=utf-8"
                label="Download table"
                size="sm"
              />
            </div>
          </>
        )
      }
    />
  )
}
