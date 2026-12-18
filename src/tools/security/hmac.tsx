import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, SelectField, TextAreaField, TextField } from './ui'
import {
  fromBase64,
  fromHex,
  requireSubtle,
  toBase64,
  toHex,
  utf8ToBytes,
} from './crypto-lib'

type Hash = 'SHA-256' | 'SHA-512'
type KeyFormat = 'text' | 'hex' | 'base64'
type OutputFormat = 'hex' | 'base64'

const HASH_OPTIONS: { value: Hash; label: string }[] = [
  { value: 'SHA-256', label: 'HMAC-SHA-256' },
  { value: 'SHA-512', label: 'HMAC-SHA-512' },
]

/** Decode the key according to the chosen input format. */
function decodeKey(key: string, format: KeyFormat): Uint8Array {
  if (format === 'hex') return fromHex(key)
  if (format === 'base64') return fromBase64(key)
  return utf8ToBytes(key)
}

/**
 * Compute an HMAC of a message with a key.
 *
 * The signature is calculated by the browser's Web Crypto API. Nothing is sent
 * anywhere and no secret is stored.
 */
export default function HmacGeneratorTool(_props: ToolComponentProps) {
  const [message, setMessage] = useState('')
  const [key, setKey] = useState('')
  const [keyFormat, setKeyFormat] = useState<KeyFormat>('text')
  const [hash, setHash] = useState<Hash>('SHA-256')
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('hex')
  const [signature, setSignature] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const sign = async () => {
    if (!key) {
      setError('Enter a key.')
      setSignature('')
      return
    }
    if (message === '') {
      setError('Enter a message to sign.')
      setSignature('')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const keyBytes = decodeKey(key, keyFormat)
      if (keyBytes.length === 0) {
        throw new Error('The key decodes to zero bytes.')
      }

      const subtle = requireSubtle()
      const cryptoKey = await subtle.importKey(
        'raw',
        keyBytes as BufferSource,
        { name: 'HMAC', hash: { name: hash } },
        false,
        ['sign'],
      )
      const result = await subtle.sign(
        'HMAC',
        cryptoKey,
        utf8ToBytes(message) as BufferSource,
      )
      const bytes = new Uint8Array(result)
      setSignature(outputFormat === 'hex' ? toHex(bytes) : toBase64(bytes))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The signature could not be calculated.')
      setSignature('')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setMessage('')
    setKey('')
    setKeyFormat('text')
    setHash('SHA-256')
    setOutputFormat('hex')
    setSignature('')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Message and key"
      outputTitle="Signature"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Message"
            htmlFor="hmg-message"
            value={message}
            onChange={setMessage}
            rows={5}
            placeholder="The payload you want to authenticate"
          />

          <SelectField
            label="Hash"
            htmlFor="hmg-hash"
            value={hash}
            onChange={setHash}
            options={HASH_OPTIONS}
          />

          <SelectField
            label="Key format"
            htmlFor="hmg-keyformat"
            value={keyFormat}
            onChange={setKeyFormat}
            options={[
              { value: 'text', label: 'Plain text' },
              { value: 'hex', label: 'Hex' },
              { value: 'base64', label: 'Base64' },
            ]}
          />

          <TextField
            label="Key"
            htmlFor="hmg-key"
            value={key}
            onChange={setKey}
            placeholder={keyFormat === 'text' ? 'my secret key' : 'deadbeef…'}
            hint="HMAC needs a secret key — a public key will not work here."
          />

          <SelectField
            label="Output format"
            htmlFor="hmg-outputformat"
            value={outputFormat}
            onChange={setOutputFormat}
            options={[
              { value: 'hex', label: 'Hex' },
              { value: 'base64', label: 'Base64' },
            ]}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void sign()} disabled={busy}>
              {busy ? 'Signing…' : 'Generate signature'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Could not sign" message={error} onRetry={() => void sign()} />}

          <Notice tone="blue">
            HMAC is computed by the Web Crypto API inside this tab. The message and the key are
            never transmitted, and no signature is stored anywhere.
          </Notice>
        </>
      }
      output={
        <>
          {!signature ? (
            <p className="text-sm text-ink-400">
              Enter a message and a key, then generate the signature.
            </p>
          ) : (
            <>
              <pre className="output-area max-h-64 overflow-auto break-all whitespace-pre-wrap">
                {signature}
              </pre>

              <StatRow>
                <StatBox label="Algorithm" value={`HMAC-${hash}`} tone="yellow" />
                <StatBox label="Output" value={outputFormat} tone="blue" />
                <StatBox
                  label="Signature length"
                  value={outputFormat === 'hex' ? `${signature.length / 2} bytes` : `${signature.length} chars`}
                  tone="mint"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={signature} label="Copy signature" size="sm" />
                <DownloadButton value={signature} filename="hmac.txt" label="Download .txt" size="sm" />
              </div>

              <Notice tone="yellow">
                An HMAC proves the message came from someone holding the key and was not altered in
                transit. It is not encryption — the message itself is not hidden.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
