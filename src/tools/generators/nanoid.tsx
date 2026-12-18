import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, TextField } from './ui'
import { randomBytes } from './random-lib'

/**
 * The default Nano ID alphabet: 64 URL-friendly characters.
 *
 * The set is deliberately irregular so the characters do not form words.
 */
const DEFAULT_ALPHABET = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict'

const PRESETS: { value: string; label: string }[] = [
  { value: DEFAULT_ALPHABET, label: 'Default (64 URL-safe characters)' },
  { value: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', label: 'Alphanumeric (62)' },
  { value: 'abcdefghijklmnopqrstuvwxyz', label: 'Lowercase letters (26)' },
  { value: '0123456789', label: 'Digits only (10)' },
  { value: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', label: 'No look-alikes (32)' },
]

/**
 * Generate a Nano ID.
 *
 * Random bytes are masked to the alphabet size and any value that lands
 * outside the alphabet is discarded and replaced, which keeps every
 * character equally likely.
 */
export function makeNanoId(size: number, alphabet: string): string {
  // Duplicates are dropped so that every character really is equally likely.
  const chars = [...new Set(alphabet)]
  if (chars.length < 2) throw new Error('The alphabet needs at least two distinct characters.')
  if (size <= 0) throw new Error('The size must be at least 1.')

  const mask = (2 << Math.floor(Math.log2(chars.length - 1))) - 1
  let id = ''

  while (id.length < size) {
    const bytes = randomBytes(size)
    for (const byte of bytes) {
      if (id.length >= size) break
      const index = byte & mask
      if (index < chars.length) id += chars[index]
    }
  }

  return id
}

/**
 * Generate Nano IDs — compact, URL-friendly random identifiers.
 */
export default function NanoIdGeneratorTool(_props: ToolComponentProps) {
  const [size, setSize] = useState(21)
  const [count, setCount] = useState(5)
  const [alphabet, setAlphabet] = useState(DEFAULT_ALPHABET)
  const [custom, setCustom] = useState('')
  const [ids, setIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const effectiveAlphabet = custom.trim() || alphabet

  const generate = () => {
    try {
      const next: string[] = []
      for (let i = 0; i < count; i++) next.push(makeNanoId(size, effectiveAlphabet))
      setIds(next)
      setError(null)
    } catch (err) {
      setIds([])
      setError(err instanceof Error ? err.message : 'Those Nano IDs could not be generated.')
    }
  }

  const reset = () => {
    setSize(21)
    setCount(5)
    setAlphabet(DEFAULT_ALPHABET)
    setCustom('')
    setIds([])
    setError(null)
  }

  const output = ids.join('\n')
  const poolSize = new Set(effectiveAlphabet).size
  const bits = size * Math.log2(poolSize || 1)

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="Nano IDs"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="ID length"
            htmlFor="nid-size"
            min={2}
            max={64}
            value={size}
            onChange={setSize}
            suffix=" chars"
          />

          <RangeField
            label="How many"
            htmlFor="nid-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="nid-alphabet">
              Alphabet preset
            </label>
            <select
              id="nid-alphabet"
              className="select"
              value={alphabet}
              disabled={custom.trim().length > 0}
              onChange={(e) => setAlphabet(e.target.value)}
            >
              {PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <TextField
            label="Custom alphabet"
            htmlFor="nid-custom"
            value={custom}
            onChange={setCustom}
            placeholder="Leave blank to use the preset"
            hint="Any characters you like. Duplicates count once towards the pool size."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-[13px]">{error}</p>
          )}

          <Notice tone="blue">
            Nano IDs are drawn from <code className="font-mono">crypto.getRandomValues</code> and
            every character is equally likely. The entropy figure is the length multiplied by the
            log base 2 of the alphabet size.
          </Notice>
        </>
      }
      output={
        <>
          {ids.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create Nano IDs.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {ids.map((id, index) => (
                  <li
                    key={`${index}-${id}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{id}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="IDs" value={ids.length} tone="yellow" />
                <StatBox label="Length" value={size} hint="characters" tone="blue" />
                <StatBox label="Alphabet" value={poolSize} hint="distinct" tone="mint" />
                <StatBox label="Est. entropy" value={`${bits.toFixed(1)}`} hint="bits per ID" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="nanoids.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
