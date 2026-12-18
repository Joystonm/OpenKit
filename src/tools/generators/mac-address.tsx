import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { randomBytes, toHex } from './random-lib'

type Format = 'colon' | 'dash' | 'cisco' | 'plain'
type Mode = 'locally-administered' | 'globally-administered' | 'multicast'

const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'colon', label: '00:1A:2B:3C:4D:5E' },
  { value: 'dash', label: '00-1A-2B-3C-4D-5E' },
  { value: 'cisco', label: '001a.2b3c.4d5e' },
  { value: 'plain', label: '001A2B3C4D5E' },
]

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: 'locally-administered', label: 'Locally administered (default)' },
  { value: 'globally-administered', label: 'Globally administered' },
  { value: 'multicast', label: 'Multicast' },
]

/** Format six bytes as a MAC address. */
function formatMac(bytes: Uint8Array, format: Format): string {
  const hex = toHex(bytes).toUpperCase()
  if (format === 'plain') return hex
  if (format === 'dash') return hex.match(/.{2}/g)!.join('-')
  if (format === 'cisco') {
    const parts = hex.match(/.{4}/g)!
    return `${parts[0]}.${parts[1]}.${parts[2]}`
  }
  return hex.match(/.{2}/g)!.join(':')
}

/**
 * Generate random MAC addresses.
 *
 * The first octet carries two flag bits: bit 0 marks a multicast address and
 * bit 1 marks a locally administered one. This tool sets them deliberately.
 */
export default function MacAddressGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(5)
  const [format, setFormat] = useState<Format>('colon')
  const [mode, setMode] = useState<Mode>('locally-administered')
  const [addresses, setAddresses] = useState<string[]>([])

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) {
      const bytes = randomBytes(6)
      // Clear the multicast bit, then set or clear the local-administration bit.
      bytes[0] &= 0xfe
      if (mode === 'locally-administered') bytes[0] |= 0x02
      if (mode === 'multicast') bytes[0] |= 0x01
      next.push(formatMac(bytes, format))
    }
    setAddresses(next)
  }

  const reset = () => {
    setCount(5)
    setFormat('colon')
    setMode('locally-administered')
    setAddresses([])
  }

  const output = addresses.join('\n')

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="MAC addresses"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many"
            htmlFor="mac-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Format"
            htmlFor="mac-format"
            value={format}
            onChange={setFormat}
            options={FORMAT_OPTIONS}
          />

          <SelectField
            label="Address type"
            htmlFor="mac-mode"
            value={mode}
            onChange={setMode}
            options={MODE_OPTIONS}
            hint="The two low bits of the first octet carry these flags."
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
            Addresses are built from six random bytes. The <strong>u</strong> bit (bit 1 of the
            first octet) is set for locally administered addresses, which is the right choice for
            anything that is not a real network card — the <strong>m</strong> bit (bit 0) marks
            multicast and is left clear unless you ask for it.
          </Notice>
        </>
      }
      output={
        <>
          {addresses.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create MAC addresses.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {addresses.map((address, index) => (
                  <li
                    key={`${index}-${address}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{address}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Addresses" value={addresses.length} tone="yellow" />
                <StatBox label="Length" value="48" hint="bits" tone="blue" />
                <StatBox
                  label="u bit"
                  value={mode === 'locally-administered' ? 'set' : 'clear'}
                  hint="locally administered"
                  tone="mint"
                />
                <StatBox
                  label="m bit"
                  value={mode === 'multicast' ? 'set' : 'clear'}
                  hint="multicast"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="mac-addresses.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
