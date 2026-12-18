import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

import { generateInvoiceNumbers } from './helpers'
import { LiveRegion, NumberField, ResultBlock, TextField } from './ui'

/**
 * Generate sequential invoice numbers from a prefix, a year, a padding width
 * and a starting number, with a preview of what comes next.
 */
export default function InvoiceNumberGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [prefix, setPrefix] = useState('INV')
  const [year, setYear] = useState('2026')
  const [includeYear, setIncludeYear] = useState(true)
  const [separator, setSeparator] = useState('-')
  const [padding, setPadding] = useState('4')
  const [start, setStart] = useState('1')
  const [count, setCount] = useState('10')

  const result = useMemo(
    () =>
      generateInvoiceNumbers({
        prefix,
        year,
        includeYear,
        separator,
        padding: Number(padding) || 4,
        start: Number(start) || 0,
        count: Number(count) || 1,
      }),
    [prefix, year, includeYear, separator, padding, start, count],
  )

  const reset = () => {
    setPrefix('INV')
    setYear('2026')
    setIncludeYear(true)
    setSeparator('-')
    setPadding('4')
    setStart('1')
    setCount('10')
  }

  const list = result.numbers.join('\n')

  return (
    <ToolShell
      inputTitle="Numbering scheme"
      outputTitle="Invoice numbers"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              id="biz-inv-prefix"
              label="Prefix"
              value={prefix}
              onChange={setPrefix}
              placeholder="INV"
            />
            <TextField
              id="biz-inv-year"
              label="Year"
              value={year}
              onChange={setYear}
              placeholder="2026"
              hint="Used when the year is switched on."
            />
            <TextField
              id="biz-inv-separator"
              label="Separator"
              value={separator}
              onChange={setSeparator}
              placeholder="-"
            />
            <NumberField
              id="biz-inv-padding"
              label="Padding width (digits)"
              value={padding}
              onChange={setPadding}
              min={1}
              max={12}
              step={1}
              hint="4 gives 0001, 0050, 0100."
            />
            <NumberField
              id="biz-inv-start"
              label="Starting number"
              value={start}
              onChange={setStart}
              min={0}
              step={1}
            />
            <NumberField
              id="biz-inv-count"
              label="How many to preview"
              value={count}
              onChange={setCount}
              min={1}
              max={200}
              step={1}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="biz-inv-include-year"
              type="checkbox"
              checked={includeYear}
              onChange={(event) => setIncludeYear(event.target.checked)}
              className="h-4 w-4 accent-[rgb(var(--c-ink))]"
            />
            <label className="text-sm" htmlFor="biz-inv-include-year">
              Include the year in the number
            </label>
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
            <StatBox label="Previewed" value={result.numbers.length} tone="blue" />
            <StatBox
              label="Padding"
              value={Math.max(1, Math.min(12, Number(padding) || 1))}
              tone="yellow"
              hint="digits"
            />
            <StatBox label="First" value={result.numbers[0] ?? '—'} tone="mint" />
            <StatBox label="Next" value={result.nextNumber} tone="coral" hint="after this block" />
          </StatRow>

          {result.warnings.length > 0 && (
            <ResultBlock label="Warnings" tone="coral">
              {result.warnings.join('\n')}
            </ResultBlock>
          )}

          <ResultBlock label="Generated numbers" tone="mint">
            {list}
          </ResultBlock>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={list} label="Copy all numbers" size="sm" />
            <CopyButton value={result.nextNumber} label="Copy next number" size="sm" />
          </div>

          <p className="hint">
            Numbers are sequential from the starting value. If a number needs more digits than the
            padding allows, it grows past the padding rather than being truncated.
          </p>
        </LiveRegion>
      }
    />
  )
}
