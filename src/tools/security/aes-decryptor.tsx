import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, SelectField, TextAreaField } from './ui'
import { decryptAes, parsePayload, type AesPayload, type KeyMode } from './aes-crypto'

/**
 * Decrypt an AES-256-GCM payload produced by the AES-256 Encryptor.
 *
 * The salt and IV are read from the payload itself, so only the passphrase
 * (or the hex key) needs to be supplied again.
 */
export default function AesDecryptorTool(_props: ToolComponentProps) {
  const [payloadText, setPayloadText] = useState('')
  const [secret, setSecret] = useState('')
  const [mode, setMode] = useState<KeyMode>('password')
  const [plaintext, setPlaintext] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const decrypt = async () => {
    if (!payloadText.trim()) {
      setError('Paste the encrypted payload first.')
      setPlaintext('')
      return
    }

    // Read the payload first: it says whether the key was derived from a
    // passphrase or used as a raw hex key.
    let payload: AesPayload
    try {
      payload = parsePayload(payloadText)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That payload could not be read.')
      setPlaintext('')
      return
    }

    const effectiveMode: KeyMode = payload.kdf === 'raw-hex-key' ? 'hex' : mode
    if (effectiveMode !== mode) setMode(effectiveMode)

    if (!secret) {
      setError(
        effectiveMode === 'hex'
          ? 'This payload needs the 64-character hex key that was used to encrypt it.'
          : 'Enter the passphrase.',
      )
      setPlaintext('')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const result = await decryptAes(payload, secret, effectiveMode)
      setPlaintext(result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The decryption failed.')
      setPlaintext('')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setPayloadText('')
    setSecret('')
    setMode('password')
    setPlaintext('')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Encrypted payload"
      outputTitle="Plaintext"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Payload"
            htmlFor="ade-payload"
            value={payloadText}
            onChange={setPayloadText}
            rows={8}
            placeholder='{"version":1,"algorithm":"AES-256-GCM", …}'
            hint="Paste the JSON envelope from the encryptor, or a compact v1.salt.iv.ciphertext string."
          />

          <SelectField
            label="Key source"
            htmlFor="ade-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'password', label: 'Passphrase (PBKDF2)' },
              { value: 'hex', label: '256-bit hex key' },
            ]}
          />

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="ade-secret">
              {mode === 'hex' ? 'Hex key (64 characters)' : 'Passphrase'}
            </label>
            <input
              id="ade-secret"
              type={mode === 'hex' ? 'text' : 'password'}
              className="input font-mono text-[13px]"
              value={secret}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setSecret(e.target.value)}
            />
            <p className="hint mt-1">
              The salt and IV come from the payload, so the same passphrase reproduces the key.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void decrypt()} disabled={busy}>
              {busy ? 'Decrypting…' : 'Decrypt'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Decryption problem" message={error} onRetry={() => void decrypt()} />}

          <Notice tone="blue">
            Decryption happens in this tab through the Web Crypto API. The payload is never sent
            anywhere, and OpenKit has no server that could see the result.
          </Notice>
        </>
      }
      output={
        <>
          {!plaintext ? (
            <p className="text-sm text-ink-400">
              Paste a payload and the matching passphrase to recover the original text.
            </p>
          ) : (
            <>
              <pre className="output-area max-h-80 overflow-auto whitespace-pre-wrap">{plaintext}</pre>

              <StatRow>
                <StatBox label="Algorithm" value="AES-256-GCM" tone="yellow" />
                <StatBox label="Result" value="Decrypted" tone="mint" />
                <StatBox
                  label="Characters"
                  value={plaintext.length}
                  tone="blue"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plaintext} label="Copy plaintext" size="sm" />
                <DownloadButton value={plaintext} filename="decrypted.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
