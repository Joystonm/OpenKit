import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { randomBytes, toBase64, toHex } from './crypto-lib'

type Format = 'hex' | 'base64' | 'base64url'

const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'hex', label: 'Hex (lowercase)' },
  { value: 'base64', label: 'Base64' },
  { value: 'base64url', label: 'Base64 URL-safe' },
]

/**
 * Generate a random secret key with a live bits-of-entropy readout.
 *
 * The readout is the length multiplied by the log base 2 of the alphabet — a
 * property of the key itself, not a claim about where it has been used.
 */
export default function SecretKeyGeneratorTool(_props: ToolComponentProps) {
  const [bits, setBits] = useState(256)
  const [count, setCount] = useState(3)
  const [format, setFormat] = useState<Format>('hex')
  const [keys, setKeys] = useState<string[]>([])

  const bytes = Math.ceil(bits / 8)
  const generatedBits = bytes * 8

  const encode = (raw: Uint8Array): string => {
    if (format === 'hex') return toHex(raw)
    const base64 = toBase64(raw)
    if (format === 'base64url') {
      return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    return base64
  }

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) next.push(encode(randomBytes(bytes)))
    setKeys(next)
  }

  const reset = () => {
    setBits(256)
    setCount(3)
    setFormat('hex')
    setKeys([])
  }

  const output = keys.join('\n')

  return (
    <ToolShell
      inputTitle="Key settings"
      outputTitle="Secret keys"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="Key size"
            htmlFor="skg-bits"
            min={64}
            max={4096}
            step={64}
            value={bits}
            onChange={setBits}
            suffix=" bits"
            hint={`Rounded to ${bytes} bytes — ${generatedBits} bits of actual key material.`}
          />

          <RangeField
            label="How many"
            htmlFor="skg-count"
            min={1}
            max={20}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Output format"
            htmlFor="skg-format"
            value={format}
            onChange={setFormat}
            options={FORMAT_OPTIONS}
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
            Keys are drawn from <code className="font-mono">crypto.getRandomValues</code> in this
            tab. The entropy readout is the key length in bytes multiplied by 8 — a description of
            the key&apos;s size, not a verification of anything.
          </Notice>
        </>
      }
      output={
        <>
          {keys.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create secret keys.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {keys.map((key, index) => (
                  <li
                    key={`${index}-${key}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{key}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Keys" value={keys.length} tone="yellow" />
                <StatBox label="Bytes" value={bytes} tone="blue" />
                <StatBox
                  label="Key material"
                  value={`${generatedBits}`}
                  hint="bits"
                  tone="mint"
                />
                <StatBox
                  label="Encoded length"
                  value={keys[0]?.length ?? 0}
                  hint="characters per key"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="secret-keys.txt" label="Download .txt" size="sm" />
              </div>

              <Notice tone="yellow">
                Store these keys somewhere safe and private. Anyone who has the key can use it, and
                OpenKit does not keep a copy for you.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
