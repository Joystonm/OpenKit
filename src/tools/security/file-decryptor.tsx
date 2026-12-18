import { useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes, readFileAsArrayBuffer, safeFilename } from '@/utils/download'
import { Notice } from './ui'
import { decryptFileBytes, parseContainer, type FileContainerHeader } from './file-crypto'

/**
 * Decrypt a file produced by the OpenKit file encryptor.
 *
 * The container is read in the browser, the passphrase is stretched locally and
 * the plaintext is offered as a download. Nothing is uploaded.
 */
export default function FileDecryptorTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [header, setHeader] = useState<FileContainerHeader | null>(null)
  const [secret, setSecret] = useState('')
  const [result, setResult] = useState<Uint8Array | null>(null)
  const [originalName, setOriginalName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** Read the container header so the panel can describe the file. */
  const inspect = async (picked: File) => {
    setFile(picked)
    setResult(null)
    setError(null)
    setHeader(null)
    try {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(picked))
      const parsed = parseContainer(bytes)
      setHeader(parsed.header)
      setOriginalName(parsed.header.originalName)
    } catch (err) {
      // A file that is not an OpenKit container is reported when the user
      // tries to decrypt it, but we can say so as soon as it is picked.
      setError(err instanceof Error ? err.message : 'That file could not be read.')
    }
  }

  const decrypt = async () => {
    if (!file) {
      setError('Choose an encrypted file.')
      setResult(null)
      return
    }
    if (!secret) {
      setError(header?.kdf === 'raw-hex-key' ? 'Enter the 64-character hex key.' : 'Enter the passphrase.')
      setResult(null)
      return
    }

    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(file))
      const decrypted = await decryptFileBytes(bytes, secret)
      setResult(decrypted.data)
      setOriginalName(decrypted.originalName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file could not be decrypted.')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setHeader(null)
    setSecret('')
    setResult(null)
    setOriginalName('')
    setError(null)
  }

  const downloadName = safeFilename(originalName || 'decrypted-file')

  return (
    <ToolShell
      inputTitle="Encrypted file and secret"
      outputTitle="Decrypted file"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => void inspect(files[0] as File)}
            accept=".okf,application/octet-stream"
            label={file ? file.name : 'Drop an encrypted .okf file'}
            hint={file ? `${formatBytes(file.size)}` : 'or click to browse'}
          />

          {header && (
            <StatRow>
              <StatBox label="Original name" value={header.originalName || '—'} tone="yellow" />
              <StatBox
                label="Key derivation"
                value={header.kdf === 'raw-hex-key' ? 'Raw 256-bit key' : 'PBKDF2-SHA-256'}
                tone="blue"
              />
              <StatBox
                label="Iterations"
                value={header.kdf === 'raw-hex-key' ? '—' : header.iterations}
                tone="mint"
              />
              <StatBox label="Ciphertext" value={formatBytes(header.ciphertextLength)} />
            </StatRow>
          )}

          <div className="flex flex-col gap-1">
            <label className="label" htmlFor="fde-secret">
              {header?.kdf === 'raw-hex-key' ? 'Hex key (64 characters)' : 'Passphrase'}
            </label>
            <input
              id="fde-secret"
              type="password"
              className="input font-mono text-[13px]"
              value={secret}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setSecret(e.target.value)}
            />
            <p className="hint mt-1">
              The secret is stretched with PBKDF2 in this tab. It is never stored or sent.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void decrypt()} disabled={busy}>
              {busy ? 'Decrypting…' : 'Decrypt file'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState title="Decryption problem" message={error} />}
        </>
      }
      output={
        <>
          {!result ? (
            <p className="text-sm text-ink-400">
              Choose an encrypted file and enter the secret it was encrypted with. The decrypted
              bytes appear here as a download.
            </p>
          ) : (
            <>
              <StatRow>
                <StatBox label="Original name" value={originalName || '—'} tone="yellow" />
                <StatBox label="Plaintext size" value={formatBytes(result.length)} tone="mint" />
              </StatRow>

              <Button
                variant="primary"
                onClick={() => downloadBlob(new Blob([result as BlobPart]), downloadName)}
              >
                Download {downloadName}
              </Button>

              <Notice tone="blue">
                Decryption happened entirely in this tab through the Web Crypto API. The
                encrypted file was read from disk, decrypted in memory and handed back to you as
                a download — nothing was uploaded.
              </Notice>

              <Notice tone="yellow">
                AES-GCM authenticates the data, so a wrong passphrase or an altered file is
                reported as an error rather than quietly producing broken output.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
