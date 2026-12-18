import { useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes, readFileAsArrayBuffer } from '@/utils/download'
import { Notice, RangeField, SelectField } from './ui'
import {
  DEFAULT_FILE_ITERATIONS,
  encryptFileBytes,
  generateFileKey,
  type FileKeyMode,
} from './file-crypto'

/**
 * Encrypt any file with a passphrase.
 *
 * The bytes are encrypted in the browser with AES-256-GCM and wrapped in a
 * self-describing container that carries the salt, the IV and the original
 * filename. Nothing is uploaded — the file never leaves this tab.
 */
export default function FileEncryptorTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [secret, setSecret] = useState('')
  const [mode, setMode] = useState<FileKeyMode>('password')
  const [iterations, setIterations] = useState(DEFAULT_FILE_ITERATIONS)
  const [result, setResult] = useState<Uint8Array | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const encrypt = async () => {
    if (!file) {
      setError('Choose a file to encrypt.')
      setResult(null)
      return
    }
    if (!secret) {
      setError(mode === 'hex' ? 'Enter a 64-character hex key.' : 'Enter a passphrase.')
      setResult(null)
      return
    }

    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(file))
      const container = await encryptFileBytes(bytes, file.name, secret, mode, iterations)
      setResult(container)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file could not be encrypted.')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setSecret('')
    setMode('password')
    setIterations(DEFAULT_FILE_ITERATIONS)
    setResult(null)
    setError(null)
  }

  const downloadName = file ? `${file.name}.okf` : 'encrypted.okf'

  return (
    <ToolShell
      inputTitle="File and secret"
      outputTitle="Encrypted file"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              setFile(files[0] ?? null)
              setResult(null)
              setError(null)
            }}
            label={file ? file.name : 'Drop a file to encrypt'}
            hint={
              file
                ? `${formatBytes(file.size)} · ${file.type || 'unknown type'}`
                : 'or click to browse — any file type'
            }
          />

          <SelectField
            label="Key source"
            htmlFor="fen-mode"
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
                <label className="label" htmlFor="fen-secret">
                  Passphrase
                </label>
                <input
                  id="fen-secret"
                  type="password"
                  className="input font-mono text-[13px]"
                  value={secret}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setSecret(e.target.value)}
                />
                <p className="hint mt-1">
                  The passphrase is stretched with PBKDF2 and never stored or sent. There is no
                  recovery — if you lose it, the file cannot be decrypted.
                </p>
              </div>

              <RangeField
                label="PBKDF2 iterations"
                htmlFor="fen-iterations"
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
              <label className="label" htmlFor="fen-hexkey">
                Hex key (64 characters)
              </label>
              <input
                id="fen-hexkey"
                type="text"
                className="input font-mono text-[13px]"
                value={secret}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => setSecret(e.target.value)}
              />
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSecret(generateFileKey())}>
                  Generate a random key
                </Button>
                <span className="hint">32 random bytes, hex-encoded.</span>
              </div>
              <p className="hint mt-1">
                Keep this key somewhere safe — it is not stored in the encrypted file.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void encrypt()} disabled={busy}>
              {busy ? 'Encrypting…' : 'Encrypt file'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Encryption problem" message={error} />}
        </>
      }
      output={
        <>
          {!result ? (
            <p className="text-sm text-ink-400">
              Pick a file, choose a secret and press Encrypt to produce a downloadable encrypted
              file.
            </p>
          ) : (
            <>
              <StatRow>
                <StatBox label="Algorithm" value="AES-256-GCM" tone="yellow" />
                <StatBox
                  label="Key derivation"
                  value={mode === 'hex' ? 'Raw 256-bit key' : 'PBKDF2-SHA-256'}
                  tone="blue"
                />
                <StatBox label="Iterations" value={mode === 'hex' ? '—' : iterations} tone="mint" />
                <StatBox
                  label="Size"
                  value={formatBytes(result.length)}
                  hint={file ? `from ${formatBytes(file.size)}` : undefined}
                />
              </StatRow>

              <Button
                variant="primary"
                onClick={() =>
                  downloadBlob(
                    new Blob([result as BlobPart], { type: 'application/octet-stream' }),
                    downloadName,
                  )
                }
              >
                Download {downloadName}
              </Button>

              <Notice tone="yellow">
                The encrypted file carries its own salt, IV and original filename, so the
                decryptor needs nothing but this file and your secret. AES-GCM authenticates the
                data: a wrong passphrase or a modified file is rejected instead of producing
                garbage.
              </Notice>

              <Notice tone="blue">
                Everything runs in this tab through the browser&apos;s Web Crypto API. The file is
                read from disk, encrypted in memory and handed straight back to you as a download
                — it is never uploaded anywhere.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
