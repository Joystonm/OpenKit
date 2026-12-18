import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { randomBytes, toBase64Url, toHex } from './core'
import { LocalOnlyNotice, Notice, RangeField, SelectField } from './ui'

/**
 * The three randomness tools of this group: a CSRF token, a nonce and a raw
 * hex string. They share a file because they differ only in presentation —
 * all three draw their bytes from `crypto.getRandomValues`.
 */
export default function TokenTools({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'sec-csrf-token-generator':
      return <CsrfTokenTool />
    case 'sec-nonce-generator':
      return <NonceTool />
    case 'sec-crypto-hex-generator':
      return <CryptoHexTool />
    default:
      return (
        <ErrorState
          title="Unknown tool"
          message={`No implementation is registered for "${tool.id}".`}
        />
      )
  }
}

/* ------------------------------------------------------------ csrf token */

const CSRF_BYTE_OPTIONS = [
  { value: '16', label: '16 bytes (128 bits)' },
  { value: '32', label: '32 bytes (256 bits)' },
  { value: '48', label: '48 bytes (384 bits)' },
  { value: '64', label: '64 bytes (512 bits)' },
]

/**
 * Generate a CSRF token.
 *
 * The token is 32 bytes of CSPRNG output shown two ways — hex and base64url.
 * Both encodings describe the *same* 256 bits; they are not two independent
 * secrets.
 */
function CsrfTokenTool() {
  const [bytes, setBytes] = useState('32')
  const [token, setToken] = useState<{ hex: string; base64url: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const byteLength = Number.parseInt(bytes, 10)
  const bits = byteLength * 8

  const generate = () => {
    try {
      const raw = randomBytes(byteLength)
      setToken({ hex: toHex(raw), base64url: toBase64Url(raw) })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The token could not be generated.')
    }
  }

  const reset = () => {
    setBytes('32')
    setToken(null)
    setError(null)
  }

  const output = token ? `hex      ${token.hex}\nbase64url ${token.base64url}` : ''

  return (
    <ToolShell
      inputTitle="Token settings"
      outputTitle="CSRF token"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Token length"
            htmlFor="sec-csrf-length"
            value={bytes}
            onChange={setBytes}
            options={CSRF_BYTE_OPTIONS}
            hint="A CSRF token only needs to be unguessable. 32 bytes is the usual choice."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate token
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The token is produced with <code className="font-mono">crypto.getRandomValues</code>, the
            browser&apos;s cryptographically secure random source. It is not checked against any
            server.
          </LocalOnlyNotice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not generate" message={error} />}

          {!token && !error && (
            <p className="text-sm text-ink-400">Press Generate token to create one.</p>
          )}

          {token && (
            <>
              <StatRow>
                <StatBox label="Entropy" value={`${bits}`} hint="bits of randomness" tone="yellow" />
                <StatBox label="Bytes" value={byteLength} tone="blue" />
                <StatBox label="Hex chars" value={token.hex.length} tone="mint" />
                <StatBox label="Base64url chars" value={token.base64url.length} />
              </StatRow>

              <div className="flex flex-col gap-2">
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Hex
                  </div>
                  <div className="mt-1 break-all font-mono text-[13px]">{token.hex}</div>
                </div>
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Base64url
                  </div>
                  <div className="mt-1 break-all font-mono text-[13px]">{token.base64url}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={token.hex} label="Copy hex" size="sm" />
                <CopyButton value={token.base64url} label="Copy base64url" size="sm" />
                <DownloadButton value={output} filename="csrf-token.txt" label="Download .txt" size="sm" />
              </div>

              <Notice tone="yellow">
                The two encodings carry the same {bits} bits — use whichever fits your form field.
                This tool only computes the value; it does not attach it to a session or verify it
                later.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}

/* ----------------------------------------------------------------- nonce */

const NONCE_BYTE_OPTIONS = [
  { value: '8', label: '8 bytes (64 bits)' },
  { value: '12', label: '12 bytes (96 bits)' },
  { value: '16', label: '16 bytes (128 bits)' },
  { value: '24', label: '24 bytes (192 bits)' },
  { value: '32', label: '32 bytes (256 bits)' },
]

/**
 * Generate nonces of a chosen byte length.
 *
 * Shows the byte count next to the hex and base64url forms so the
 * relationship between the two is obvious.
 */
function NonceTool() {
  const [bytes, setBytes] = useState('16')
  const [count, setCount] = useState(3)
  const [nonces, setNonces] = useState<{ hex: string; base64url: string }[]>([])
  const [error, setError] = useState<string | null>(null)

  const byteLength = Number.parseInt(bytes, 10)
  const bits = byteLength * 8

  const generate = () => {
    try {
      const next: { hex: string; base64url: string }[] = []
      for (let i = 0; i < count; i++) {
        const raw = randomBytes(byteLength)
        next.push({ hex: toHex(raw), base64url: toBase64Url(raw) })
      }
      setNonces(next)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The nonces could not be generated.')
    }
  }

  const reset = () => {
    setBytes('16')
    setCount(3)
    setNonces([])
    setError(null)
  }

  const output = nonces
    .map((nonce) => `${nonce.hex}  ${nonce.base64url}`)
    .join('\n')

  return (
    <ToolShell
      inputTitle="Nonce settings"
      outputTitle="Nonces"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Nonce length"
            htmlFor="sec-nonce-length"
            value={bytes}
            onChange={setBytes}
            options={NONCE_BYTE_OPTIONS}
            hint="A nonce only has to be unique within its context — it does not need to be secret."
          />

          <RangeField
            label="How many"
            htmlFor="sec-nonce-count"
            min={1}
            max={20}
            value={count}
            onChange={setCount}
            hint="Each nonce is an independent draw from the CSPRNG."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate nonces
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            <code className="font-mono">crypto.getRandomValues</code> supplies the bytes. The
            entropy figure below is <code className="font-mono">bytes × 8</code> — a property of the
            output, not a verification against a server.
          </LocalOnlyNotice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not generate" message={error} />}

          {!nonces.length && !error && (
            <p className="text-sm text-ink-400">Press Generate nonces to create them.</p>
          )}

          {nonces.length > 0 && (
            <>
              <StatRow>
                <StatBox label="Nonces" value={nonces.length} tone="yellow" />
                <StatBox label="Bytes each" value={byteLength} tone="blue" />
                <StatBox label="Bits each" value={bits} tone="mint" />
                <StatBox label="Hex chars" value={nonces[0].hex.length} />
              </StatRow>

              <ol className="flex flex-col gap-1.5">
                {nonces.map((nonce, index) => (
                  <li
                    key={`${index}-${nonce.hex}`}
                    className="flex flex-col gap-1 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 shrink-0 border-2 border-ink bg-accent-blue px-1 text-center font-mono text-[10px] font-bold">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 break-all font-mono text-[12px]">
                        {nonce.hex}
                      </span>
                    </div>
                    <div className="pl-8 text-[11px] text-ink-600">
                      base64url <span className="break-all font-mono">{nonce.base64url}</span>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="nonces.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------- crypto hex */

/**
 * Generate a hex string of a chosen length.
 *
 * The entropy readout updates live as the length changes, because the bits a
 * hex string carries are exactly `length × 4`.
 */
function CryptoHexTool() {
  const [length, setLength] = useState(32)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const bits = useMemo(() => length * 4, [length])

  const generate = () => {
    try {
      setValue(toHex(randomBytes(length)))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The value could not be generated.')
    }
  }

  const reset = () => {
    setLength(32)
    setValue('')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Hex settings"
      outputTitle="Hex string"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <RangeField
            label="Hex characters"
            htmlFor="sec-hex-length"
            min={8}
            max={512}
            step={8}
            value={length}
            onChange={setLength}
            hint="Each hex character carries 4 bits, so this many characters carry the figure below."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The bytes come from <code className="font-mono">crypto.getRandomValues</code> and are
            then hex-encoded.
          </LocalOnlyNotice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not generate" message={error} />}

          <StatRow>
            <StatBox label="Entropy" value={`${bits}`} hint="bits (length × 4)" tone="yellow" />
            <StatBox label="Characters" value={length} tone="blue" />
            <StatBox label="Bytes" value={length / 2} tone="mint" />
          </StatRow>

          <div aria-live="polite">
            {value ? (
              <>
                <div className="border-2 border-ink bg-card px-3 py-2">
                  <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                    Hex
                  </div>
                  <div className="mt-1 break-all font-mono text-[13px]">{value}</div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={value} label="Copy hex" size="sm" />
                  <DownloadButton value={value} filename="random.hex" label="Download .hex" size="sm" />
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-400">Press Generate to create a hex string.</p>
            )}
          </div>

          <Notice tone="yellow">
            {bits} bits is what a {length}-character hex string can carry at most. It is an
            arithmetic property of the string, not a statement that anything has been checked
            against a server.
          </Notice>
        </>
      }
    />
  )
}
