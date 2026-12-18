import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes, SelectField } from './lib/toolkit'
import {
  type EncryptionAlgorithm,
  encryptPdfDocument,
  isAesAvailable,
  PERMISSION_PRESETS,
} from './lib/encrypt'

/** A rough strength reading for a password. */
function ratePassword(password: string): { score: number; label: string; entropy: number } {
  if (!password) return { score: 0, label: 'Empty', entropy: 0 }
  let pool = 0
  if (/[a-z]/.test(password)) pool += 26
  if (/[A-Z]/.test(password)) pool += 26
  if (/[0-9]/.test(password)) pool += 10
  if (/[^A-Za-z0-9]/.test(password)) pool += 33
  const entropy = password.length * Math.log2(pool || 1)
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (password.length >= 16) score += 1
  if (pool >= 60) score += 1
  if (pool >= 80) score += 1
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong']
  return { score, label: labels[Math.min(score, labels.length - 1)], entropy }
}

export default function PdfPasswordTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [userPassword, setUserPassword] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [algorithm, setAlgorithm] = useState<EncryptionAlgorithm>('aes-128')
  const [permissions, setPermissions] = useState('full')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
        throwOnInvalidObject: false,
      })
      setFile({ name: incoming.name, size: incoming.size, bytes })
      void doc
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const protect = async () => {
    if (!file) return
    if (!userPassword) {
      setError('Choose a password that opens the document.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const bytes = await encryptPdfDocument(doc, {
        userPassword,
        ownerPassword,
        algorithm,
        permissions: PERMISSION_PRESETS[permissions as keyof typeof PERMISSION_PRESETS],
      })
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-protected.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not protect this PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setUserPassword('')
    setOwnerPassword('')
  }

  const strength = ratePassword(userPassword)

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to protect"
        outputTitle="Protected PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="A standard security handler password is written into the file."
              disabled={busy}
            />
            {file && (
              <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">{file.name}</p>
                  <p className="font-mono text-[11px] text-ink-600">{formatBytes(file.size)}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Remove
                </Button>
              </div>
            )}
            <div className="min-w-0">
              <label className="label" htmlFor="pdf-user-password">
                Password to open the document
              </label>
              <input
                id="pdf-user-password"
                type="password"
                className="input"
                value={userPassword}
                onChange={(event) => setUserPassword(event.target.value)}
                autoComplete="new-password"
              />
              {userPassword && (
                <div className="mt-2 border-2 border-ink bg-white px-2 py-1">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[11px] font-bold uppercase tracking-wider">
                      {strength.label}
                    </span>
                    <span className="font-mono text-[11px] text-ink-600">
                      ≈ {Math.round(strength.entropy)} bits
                    </span>
                  </div>
                  <div className="mt-1 flex gap-1">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <span
                        key={index}
                        className={`h-2 flex-1 border-2 border-ink ${
                          index < strength.score ? 'bg-accent-mint' : 'bg-white'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="pdf-owner-password">
                Owner password (optional)
              </label>
              <input
                id="pdf-owner-password"
                type="password"
                className="input"
                value={ownerPassword}
                onChange={(event) => setOwnerPassword(event.target.value)}
                autoComplete="new-password"
              />
              <p className="hint mt-1">
                Left empty, the open password is used. An owner password unlocks the document
                without the restrictions below.
              </p>
            </div>
            <SelectField
              id="pdf-algorithm"
              label="Encryption"
              value={algorithm}
              onChange={(value) => setAlgorithm(value as EncryptionAlgorithm)}
              options={[
                { value: 'aes-128', label: 'AES-128 (PDF 1.6, recommended)' },
                { value: 'rc4-128', label: 'RC4-128 (PDF 1.4, older readers)' },
              ]}
              hint={
                isAesAvailable()
                  ? undefined
                  : 'This browser session has no Web Crypto API, so only RC4 is available.'
              }
            />
            <SelectField
              id="pdf-permissions"
              label="Permissions for readers"
              value={permissions}
              onChange={setPermissions}
              options={[
                { value: 'full', label: 'Everything allowed' },
                { value: 'noPrint', label: 'No printing' },
                { value: 'readOnly', label: 'Read only — no printing, editing or copying' },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void protect()} disabled={busy || !file}>
                {busy ? 'Encrypting…' : 'Protect PDF'}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            </div>
            {error && <ErrorState message={error} onRetry={() => setError(null)} />}
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Source" value={file ? file.name : '—'} tone="yellow" />
              <StatBox
                label="Encryption"
                value={algorithm === 'aes-128' ? 'AES-128' : 'RC4-128'}
                tone="blue"
              />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download protected PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                The password is written into the PDF with the standard security handler, so
                Acrobat, Preview, Chrome and pdf.js all ask for it when the file is opened.
              </p>
            )}
            <p className="mt-3 border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed">
              This is a real PDF password, not a lock screen: the document contents are encrypted
              and unreadable without the password. It is not a digital signature and does not
              certify who sent the file. There is no recovery — if the password is lost, the
              document cannot be opened.
            </p>
          </>
        }
      />
    </div>
  )
}
