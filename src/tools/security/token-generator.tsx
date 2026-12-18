import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { entropyBits, randomString } from './crypto-lib'

type Alphabet = 'url' | 'hex' | 'alnum' | 'base62' | 'digits'

const ALPHABETS: Record<Alphabet, { chars: string; label: string; note: string }> = {
  url: {
    chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
    label: 'URL-safe (A–Z a–z 0–9 - _)',
    note: 'Safe in query strings and URLs without percent-encoding.',
  },
  hex: {
    chars: '0123456789abcdef',
    label: 'Hex (0–9 a–f)',
    note: 'Sixteen characters — one byte is two hex characters.',
  },
  alnum: {
    chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    label: 'Alphanumeric',
    note: 'Letters and digits only.',
  },
  base62: {
    chars: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    label: 'Base62',
    note: 'The digits in front, so tokens sort consistently.',
  },
  digits: {
    chars: '0123456789',
    label: 'Digits only',
    note: 'Only ten possibilities per character — short codes are easy to guess.',
  },
}

/**
 * Generate URL-safe random tokens with a live entropy readout.
 *
 * The entropy figure is computed from the length and the alphabet size; it
 * describes the token's properties and is not a claim about how it was
 * verified.
 */
export default function RandomTokenGeneratorTool(_props: ToolComponentProps) {
  const [alphabet, setAlphabet] = useState<Alphabet>('url')
  const [length, setLength] = useState(32)
  const [count, setCount] = useState(5)
  const [tokens, setTokens] = useState<string[]>([])

  const chars = ALPHABETS[alphabet].chars
  const bits = useMemo(() => entropyBits(length, chars.length), [length, chars.length])

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) next.push(randomString(chars, length))
    setTokens(next)
  }

  const reset = () => {
    setAlphabet('url')
    setLength(32)
    setCount(5)
    setTokens([])
  }

  const output = tokens.join('\n')

  return (
    <ToolShell
      inputTitle="Token settings"
      outputTitle="Tokens"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Alphabet"
            htmlFor="rtg-alphabet"
            value={alphabet}
            onChange={setAlphabet}
            options={(Object.keys(ALPHABETS) as Alphabet[]).map((key) => ({
              value: key,
              label: ALPHABETS[key].label,
            }))}
            hint={ALPHABETS[alphabet].note}
          />

          <RangeField
            label="Length"
            htmlFor="rtg-length"
            min={4}
            max={256}
            value={length}
            onChange={setLength}
            suffix=" chars"
          />

          <RangeField
            label="How many"
            htmlFor="rtg-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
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
            Tokens are produced with <code className="font-mono">crypto.getRandomValues</code> inside
            this tab. The entropy figure is <code className="font-mono">length × log2(alphabet)</code>{' '}
            — an arithmetic property of the token, not a verification against a server.
          </Notice>
        </>
      }
      output={
        <>
          {tokens.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create tokens.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {tokens.map((token, index) => (
                  <li
                    key={`${index}-${token}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{token}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Tokens" value={tokens.length} tone="yellow" />
                <StatBox label="Length" value={length} tone="blue" />
                <StatBox label="Alphabet" value={chars.length} hint="characters" tone="mint" />
                <StatBox
                  label="Entropy"
                  value={`${bits.toFixed(1)}`}
                  hint="bits per token"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="tokens.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
