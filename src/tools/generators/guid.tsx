import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { randomBytes, toHex } from './random-lib'

type Format = 'dashed' | 'plain' | 'braces' | 'urn'

const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'dashed', label: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
  { value: 'plain', label: 'No dashes' },
  { value: 'braces', label: '{xxxxxxxx-…}' },
  { value: 'urn', label: 'urn:uuid:xxxxxxxx-…' },
]

/**
 * Format 16 random bytes as an RFC 4122 version 4 UUID.
 *
 * The version nibble (4) and the variant bits (10) are set exactly as the RFC
 * requires, so the result is a structurally valid random UUID.
 */
export function formatGuid(bytes: Uint8Array, format: Format): string {
  const hex = toHex(bytes)
  const dashed = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  switch (format) {
    case 'plain':
      return hex
    case 'braces':
      return `{${dashed}}`
    case 'urn':
      return `urn:uuid:${dashed}`
    default:
      return dashed
  }
}

/**
 * Generate random GUIDs (version 4 UUIDs).
 *
 * Each one is built from 16 bytes drawn with `crypto.getRandomValues`, with
 * the version and variant bits set as RFC 4122 specifies.
 */
export default function GuidGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(5)
  const [format, setFormat] = useState<Format>('dashed')
  const [uppercase, setUppercase] = useState(false)
  const [guids, setGuids] = useState<string[]>([])

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) {
      const bytes = randomBytes(16)
      bytes[6] = (bytes[6] & 0x0f) | 0x40 // version 4
      bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant 10
      let value = formatGuid(bytes, format)
      if (uppercase) value = value.toUpperCase()
      next.push(value)
    }
    setGuids(next)
  }

  const reset = () => {
    setCount(5)
    setFormat('dashed')
    setUppercase(false)
    setGuids([])
  }

  const output = guids.join('\n')

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="GUIDs"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many"
            htmlFor="gid-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Format"
            htmlFor="gid-format"
            value={format}
            onChange={setFormat}
            options={FORMAT_OPTIONS}
          />

          <div className="flex items-center gap-2">
            <input
              id="gid-uppercase"
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
              className="h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
            />
            <label
              className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
              htmlFor="gid-uppercase"
            >
              Uppercase
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Each GUID is a version 4 UUID: 16 bytes from{' '}
            <code className="font-mono">crypto.getRandomValues</code> with the RFC 4122 version
            and variant bits set. It is a random identifier, not a token with any server behind it.
          </Notice>
        </>
      }
      output={
        <>
          {guids.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create GUIDs.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {guids.map((guid, index) => (
                  <li
                    key={`${index}-${guid}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{guid}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="GUIDs" value={guids.length} tone="yellow" />
                <StatBox label="Version" value="4" hint="random" tone="blue" />
                <StatBox label="Variant" value="10" hint="RFC 4122" tone="mint" />
                <StatBox label="Bits" value={122} hint="of 128 are random" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="guids.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
