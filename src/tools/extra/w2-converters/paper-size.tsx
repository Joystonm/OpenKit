import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  PAPER_SIZES,
  findPaperSize,
  formatNumber,
  mmToInches,
  paperAreaCm2,
  paperAreaM2,
  paperAspectRatio,
  paperWeightGrams,
  parseNumeric,
} from './lib'
import { Field, LiveRegion, Note, ResultTable, Select } from './ui'

/**
 * Paper size converter.
 *
 * The ISO A and B series alongside the North American sizes, in millimetres,
 * inches, area and aspect ratio, with an optional sheet weight for a given
 * paper weight in grams per square metre.
 */
export default function PaperSizeConverter({ tool }: ToolComponentProps) {
  const [sizeId, setSizeId] = useState('a4')
  const [gsm, setGsm] = useState('80')

  const result = useMemo(() => {
    const size = findPaperSize(sizeId)
    if (!size) return { ok: false as const, error: 'That paper size is not in the table.' }
    const gsmValue = parseNumeric(gsm)
    if (gsmValue === null || gsmValue < 0) {
      return { ok: false as const, error: 'Enter a paper weight of zero or more grams per square metre.' }
    }

    const areaM2 = paperAreaM2(size)
    const aspect = paperAspectRatio(size)
    const weight = paperWeightGrams(size, gsmValue)

    const summary = [
      `${size.label} (${size.series}): ${size.widthMm} × ${size.heightMm} mm`,
      `${formatNumber(mmToInches(size.widthMm), 6)} × ${formatNumber(mmToInches(size.heightMm), 6)} in`,
      `Area: ${formatNumber(areaM2, 8)} m² (${formatNumber(paperAreaCm2(size), 8)} cm²)`,
      `Aspect ratio: ${formatNumber(aspect, 8)}`,
    ].join('\n')

    return { ok: true as const, error: null, size, areaM2, aspect, weight, summary, gsmValue }
  }, [sizeId, gsm])

  const reset = () => {
    setSizeId('a4')
    setGsm('80')
  }

  return (
    <ToolShell
      inputTitle="Paper size"
      outputTitle={tool.name}
      input={
        <div className="flex flex-col gap-3">
          <Select
            label="Paper size"
            value={sizeId}
            onChange={setSizeId}
            options={PAPER_SIZES.map((size) => ({
              value: size.id,
              label: `${size.label} — ${size.series} (${size.note})`,
            }))}
          />
          <Field
            label="Paper weight (g/m²)"
            value={gsm}
            onChange={setGsm}
            type="number"
            step="any"
            inputMode="decimal"
            hint="Standard office copy paper is 80 g/m²."
          />
          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <LiveRegion>
          {!result.ok ? (
            <ErrorState title="Check the inputs" message={result.error} onRetry={reset} />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Size (mm)"
                  tone="yellow"
                  value={`${result.size.widthMm} × ${result.size.heightMm}`}
                  hint={result.size.note}
                />
                <StatBox
                  label="Size (inches)"
                  tone="blue"
                  value={`${formatNumber(mmToInches(result.size.widthMm), 6)} × ${formatNumber(
                    mmToInches(result.size.heightMm),
                    6,
                  )}`}
                  hint="to six decimal places"
                />
                <StatBox
                  label="Area"
                  tone="mint"
                  value={`${formatNumber(result.areaM2, 8)} m²`}
                  hint={`${formatNumber(paperAreaCm2(result.size), 8)} cm²`}
                />
                <StatBox
                  label="Aspect ratio"
                  tone="coral"
                  value={formatNumber(result.aspect, 8)}
                  hint={`weight at ${formatNumber(result.gsmValue)} g/m²: ${formatNumber(result.weight, 8)} g`}
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={result.summary} label="Copy summary" size="sm" />
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Every standard size
                </h3>
                <ResultTable
                  head={['Size', 'mm', 'Inches', 'Area (m²)', 'Ratio']}
                  rows={PAPER_SIZES.map((size) => [
                    size.label,
                    `${size.widthMm} × ${size.heightMm}`,
                    `${formatNumber(mmToInches(size.widthMm), 4)} × ${formatNumber(
                      mmToInches(size.heightMm),
                      4,
                    )}`,
                    formatNumber(paperAreaM2(size), 8),
                    formatNumber(paperAspectRatio(size), 6),
                  ])}
                  align={['left', 'left', 'right', 'right', 'right']}
                />
              </div>

              <Note tone="blue">
                Every sheet of the ISO A and B series has an aspect ratio of √2 (about
                1.4142) — that is what makes A4 fit perfectly when scaled by two. Halving
                A0 gives A1, halving A1 gives A2, and so on down to A6.
              </Note>
            </>
          )}
        </LiveRegion>
      }
    />
  )
}
