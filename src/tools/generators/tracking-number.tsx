import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'
import { escapeTemplate, fillTemplate, TEMPLATE_HINT } from './format-template'

const CARRIERS: { value: string; label: string; template: string }[] = [
  { value: 'generic', label: 'Generic (prefix + digits)', template: 'TN-NNNNNNNNNN' },
  { value: 'ups', label: 'UPS-style (1Z…)', template: '1ZAAAAAANNNNNNNNNN' },
  { value: 'fedex', label: 'FedEx-style (12 digits)', template: 'NNNNNNNNNNNN' },
  { value: 'dhl', label: 'DHL-style (10 digits)', template: 'NNNNNNNNNN' },
  { value: 'custom', label: 'Custom pattern', template: '' },
]

/**
 * Generate tracking numbers in the format used by common carriers.
 *
 * These are format samples for testing a checkout or a label printer. They
 * are not registered with any carrier and will not be found in a carrier's
 * tracking system.
 */
export default function TrackingNumberGeneratorTool(_props: ToolComponentProps) {
  const [carrier, setCarrier] = useState('generic')
  const [prefix, setPrefix] = useState('TN')
  const [pattern, setPattern] = useState('TN-NNNNNNNNNN')
  const [count, setCount] = useState(8)
  const [seed, setSeed] = useState('')
  const [numbers, setNumbers] = useState<string[]>([])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const carrierPreset = CARRIERS.find((item) => item.value === carrier)
    // The prefix is user text, so it is escaped before it becomes part of the
    // template — otherwise a prefix such as "TN" would be read as placeholders.
    const safePrefix = escapeTemplate(prefix.trim().toUpperCase() || 'TN')
    const template =
      carrier === 'custom'
        ? pattern
        : carrierPreset && carrierPreset.template
          ? carrierPreset.template.replace('TN', () => safePrefix)
          : pattern

    const next: string[] = []
    for (let i = 0; i < count; i++) {
      next.push(fillTemplate(template, rng))
    }
    setNumbers(next)
  }

  const reset = () => {
    setCarrier('generic')
    setPrefix('TN')
    setPattern('TN-NNNNNNNNNN')
    setCount(8)
    setSeed('')
    setNumbers([])
  }

  const output = numbers.join('\n')

  return (
    <ToolShell
      inputTitle="Format"
      outputTitle="Tracking numbers"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Carrier format"
            htmlFor="trk-carrier"
            value={carrier}
            onChange={setCarrier}
            options={CARRIERS.map((item) => ({ value: item.value, label: item.label }))}
          />

          {carrier !== 'custom' && carrier !== 'fedex' && carrier !== 'dhl' && (
            <TextField
              label="Prefix"
              htmlFor="trk-prefix"
              value={prefix}
              onChange={setPrefix}
              placeholder="TN"
              hint="Up to two letters."
            />
          )}

          {carrier === 'custom' && (
            <TextField
              label="Pattern"
              htmlFor="trk-pattern"
              value={pattern}
              onChange={setPattern}
              placeholder="TN-NNNNNNNNNN"
              hint={TEMPLATE_HINT}
            />
          )}

          <RangeField
            label="How many"
            htmlFor="trk-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <TextField
            label="Seed (optional)"
            htmlFor="trk-seed"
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
            These are <strong>format samples</strong> that match the shape of common carrier
            tracking numbers, useful for testing a checkout page or a label template. They are not
            registered with any carrier and no carrier will find a parcel for them.
          </Notice>
        </>
      }
      output={
        <>
          {numbers.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create tracking numbers.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {numbers.map((number, index) => (
                  <li
                    key={`${index}-${number}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{number}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Numbers" value={numbers.length} tone="yellow" />
                <StatBox
                  label="Format"
                  value={CARRIERS.find((item) => item.value === carrier)?.label.split(' (')[0] ?? 'custom'}
                  tone="blue"
                />
                <StatBox
                  label="Length"
                  value={numbers[0]?.length ?? 0}
                  hint="characters"
                  tone="mint"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="tracking-numbers.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
