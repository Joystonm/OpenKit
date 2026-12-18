import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextAreaField } from './ui'
import { DEFAULT_ITERATIONS, encryptAes, generateHexKey, type KeyMode } from './aes-crypto'

/**
 * Encrypt text with AES-256-GCM.
 *
 * The key is derived in the browser with PBKDF2-HMAC-SHA-256 (or taken
 * directly from a 256-bit hex key), and the random salt and IV travel with
 * the ciphertext so the result can be decrypted again.
 */
export default function AesEncryptorTool(_props: ToolComponentProps) {
  const [plaintext, setPlaintext] = useState('')
  const [secret, setSecret] = useState('')
  const [mode, setMode] = useState<KeyMode>('password')
  const [iterations, setIterations] = useState(DEFAULT_ITERATIONS)
  const [payload, setPayload] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const encrypt = async () => {
    if (!plaintext) {
      setError('Enter some text to encrypt.')
      setPayload('')
      return
    }
    if (!secret) {
      setError(mode === 'hex' ? 'Enter a 64-character hex key.' : 'Enter a passphrase.')
      setPayload('')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const result = await encryptAes(plaintext, secret, mode, iterations)
      setPayload(JSON.stringify(result, null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The encryption failed.')
      setPayload('')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setPlaintext('')
    setSecret('')
    setMode('password')
    setIterations(DEFAULT_ITERATIONS)
    setPayload('')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Plaintext"
      outputTitle="Encrypted payload"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Text to encrypt"
            htmlFor="aen-plaintext"
            value={plaintext}
            onChange={setPlaintext}
            rows={6}
            placeholder="Paste the message you want to protect"
          />

          <SelectField
            label="Key source"
            htmlFor="aen-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'password', label: 'Derive from a passphrase (PBKDF2)' },
              { value: 'hex', label: 'Use a 256-bit hex key directly' },
            ]}
          />

          {mode === 'password' ? (
            <>
              <div className="flex flex-col gap-1">
                <label className="label" htmlFor="aen-secret">
                  Passphrase
                </label>
                <input
                  id="aen-secret"
                  type="password"
                  className="input font-mono text-[13px]"
                  value={secret}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setSecret(e.target.value)}
                />
                <p className="hint mt-1">
                  The passphrase is stretched with PBKDF2; it is never stored or sent.
                </p>
              </div>

              <RangeField
                label="PBKDF2 iterations"
                htmlFor="aen-iterations"
                min={10000}
                max={600000}
                step={10000}
                value={iterations}
                onChange={setIterations}
                hint="More iterations slow down guessing. 210,000 is a common modern default."
              />
            </>
          ) : (
            <div className="flex flex-col gap-1">
              <label className="label" htmlFor="aen-hexkey">
                Hex key (64 characters)
              </label>
              <input
                id="aen-hexkey"
                type="text"
                className="input font-mono text-[13px]"
                value={secret}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => setSecret(e.target.value)}
              />
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSecret(generateHexKey())}>
                  Generate a random key
                </Button>
                <span className="hint">32 random bytes, hex-encoded.</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void encrypt()} disabled={busy}>
              {busy ? 'Encrypting…' : 'Encrypt'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Encryption problem" message={error} />}

          <Notice tone="blue">
            AES-256-GCM runs through the browser&apos;s Web Crypto API. The plaintext, the
            passphrase and the resulting ciphertext all stay in this tab — nothing is uploaded and
            no server sees the data.
          </Notice>
        </>
      }
      output={
        <>
          {!payload ? (
            <p className="text-sm text-ink-400">
              Encrypt some text to produce a payload you can paste into the decryptor.
            </p>
          ) : (
            <>
              <pre className="output-area max-h-80 overflow-auto">{payload}</pre>

              <StatRow>
                <StatBox label="Algorithm" value="AES-256-GCM" tone="yellow" />
                <StatBox
                  label="Key derivation"
                  value={mode === 'hex' ? 'Raw 256-bit key' : 'PBKDF2-SHA-256'}
                  tone="blue"
                />
                <StatBox
                  label="Iterations"
                  value={mode === 'hex' ? '—' : iterations}
                  tone="mint"
                />
                <StatBox label="Salt / IV" value="16 B / 12 B" hint="random per message" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={payload} label="Copy payload" size="sm" />
                <DownloadButton
                  value={payload}
                  filename="encrypted.json"
                  mime="application/json;charset=utf-8"
                  label="Download .json"
                  size="sm"
                />
              </div>

              <Notice tone="yellow">
                Keep the salt and IV — they are stored inside the payload because the decryptor
                needs them. The GCM authentication tag travels with the ciphertext, so a tampered
                payload fails to decrypt instead of returning garbage.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
