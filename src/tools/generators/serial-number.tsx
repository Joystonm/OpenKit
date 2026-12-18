import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'
import { countPlaceholders, fillTemplate, templateEntropyBits, TEMPLATE_HINT } from './format-template'

const PRESETS: { value: string; label: string }[] = [
  { value: 'SN-AAAA-NNNN', label: 'SN-AAAA-NNNN' },
  { value: 'XXXX-XXXX-XXXX', label: 'XXXX-XXXX-XXXX (shared character runs)' },
  { value: 'AAA-NNNNNN-A', label: 'AAA-NNNNNN-A' },
  { value: 'NNNNNNNNNN', label: 'NNNNNNNNNN (numeric only)' },
  { value: 'AA-NN-NNNN-NN', label: 'AA-NN-NNNN-NN' },
]

/**
 * Generate serial numbers from a pattern.
 *
 * `A` is a letter, `N` a digit and `X` a letter or digit. A placeholder fills
 * in when it stands on its own between separators or when it runs in pairs or
 * more, so a literal prefix such as `SN` is left alone. A run of `X`
 * placeholders shares a single character.
 */
export default function SerialNumberGeneratorTool(_props: ToolComponentProps) {
  const [template, setTemplate] = useState('SN-AAAA-NNNN')
  const [count, setCount] = useState(8)
  const [seed, setSeed] = useState('')
  const [serials, setSerials] = useState<string[]>([])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []
    for (let i = 0; i < count; i++) {
      next.push(fillTemplate(template, rng))
    }
    setSerials(next)
  }

  const reset = () => {
    setTemplate('SN-AAAA-NNNN')
    setCount(8)
    setSeed('')
    setSerials([])
  }

  const output = serials.join('\n')
  const placeholders = countPlaceholders(template)
  const bits = templateEntropyBits(template)

  return (
    <ToolShell
      inputTitle="Pattern"
      outputTitle="Serial numbers"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Preset"
            htmlFor="sng-preset"
            value={PRESETS.some((preset) => preset.value === template) ? template : 'custom'}
            onChange={(value) => {
              if (value !== 'custom') setTemplate(value)
            }}
            options={[
              ...PRESETS.map((preset) => ({ value: preset.value, label: preset.label })),
              { value: 'custom', label: 'Custom pattern' },
            ]}
          />

          <TextField
            label="Pattern"
            htmlFor="sng-template"
            value={template}
            onChange={setTemplate}
            placeholder="SN-AAAA-NNNN"
            hint={TEMPLATE_HINT}
          />

          <RangeField
            label="How many"
            htmlFor="sng-count"
            min={1}
            max={100}
            value={count}
            onChange={setCount}
          />

          <TextField
            label="Seed (optional)"
            htmlFor="sng-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
            hint="A seed makes the serial numbers reproducible."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Without a seed the characters come from{' '}
            <code className="font-mono">crypto.getRandomValues</code>. These are format samples —
            they are not registered with any manufacturer or registry.
          </Notice>
        </>
      }
      output={
        <>
          {serials.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create serial numbers.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {serials.map((serial, index) => (
                  <li
                    key={`${index}-${serial}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{serial}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Serials" value={serials.length} tone="yellow" />
                <StatBox label="Random chars" value={placeholders} tone="blue" />
                <StatBox label="Length" value={serials[0]?.length ?? 0} hint="characters" tone="mint" />
                <StatBox label="Est. entropy" value={`${bits.toFixed(0)}`} hint="bits each" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="serial-numbers.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
