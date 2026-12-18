import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/utils/download'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Attach files to a PDF.
 *
 * The document is rebuilt in the browser with `pdf-lib`; nothing is uploaded.
 */

interface Attachment {
  name: string
  size: number
  type: string
  bytes: Uint8Array
}

export default function PdfAttachmentAdderTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const acceptPdf = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = await readFileBytes(incoming)
      await loadPdfDocument(bytes)
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const acceptFiles = async (files: File[]) => {
    setBusy(true)
    setError(null)
    try {
      const read = await Promise.all(
        files.map(async (incoming) => ({
          name: incoming.name,
          size: incoming.size,
          type: incoming.type || 'application/octet-stream',
          bytes: await readFileBytes(incoming),
        })),
      )
      setAttachments((current) => [...current, ...read])
    } catch (caught) {
      setError(friendlyError(caught, 'Could not read those files.'))
    } finally {
      setBusy(false)
    }
  }

  const build = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await loadPdfDocument(file.bytes)
      for (const attachment of attachments) {
        await doc.attach(attachment.bytes, attachment.name, {
          mimeType: attachment.type,
          description: description.trim() || undefined,
        })
      }
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-with-attachments.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not attach those files.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setAttachments([])
    setDescription('')
    setResult(null)
    setError(null)
  }

  const totalSize = attachments.reduce((total, item) => total + item.size, 0)

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF and files"
        outputTitle="PDF with attachments"
        inputAccent="blue"
        outputAccent="yellow"
        input={
          <>
            <FileDrop
              onFiles={(files) => void acceptPdf(files)}
              accept=".pdf,application/pdf"
              label="Drop the PDF here"
              hint="the document the files will be attached to"
              disabled={busy}
            />
            {file && <FileSummary name={file.name} size={file.size} onClear={reset} />}

            <FileDrop
              onFiles={(files) => void acceptFiles(files)}
              multiple
              label="Drop the files to attach here"
              hint="any kind of file — images, documents, spreadsheets"
              disabled={busy}
            />

            {attachments.length > 0 && (
              <ul className="flex flex-col gap-1">
                {attachments.map((attachment, index) => (
                  <li
                    key={`${attachment.name}-${index}`}
                    className="flex items-center justify-between gap-3 border-2 border-ink bg-card px-2 py-1"
                  >
                    <span className="min-w-0 flex-1 truncate font-mono text-[12px]">
                      {attachment.name}
                    </span>
                    <span className="font-mono text-[11px] text-ink-600">
                      {formatBytes(attachment.size)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setAttachments((current) => current.filter((_, i) => i !== index))
                      }
                      aria-label={`Remove ${attachment.name}`}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <div className="min-w-0">
              <label className="label" htmlFor="attachment-description">
                Description for every file
              </label>
              <input
                id="attachment-description"
                type="text"
                className="input"
                value={description}
                placeholder="Signed contract and invoice"
                onChange={(event) => setDescription(event.target.value)}
              />
              <p className="hint mt-1">Optional. Readers show this next to the file name.</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void build()}
                disabled={busy || !file || attachments.length === 0}
              >
                {busy ? 'Working…' : 'Attach and download'}
              </Button>
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            </div>
            {error && (
              <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-xs leading-relaxed">
                {error}
              </p>
            )}
          </>
        }
        output={
          <>
            <StatRow>
              <StatBox label="Attachments" value={attachments.length} tone="blue" />
              <StatBox label="Added size" value={formatBytes(totalSize)} tone="yellow" />
              <StatBox label="Original" value={formatBytes(file?.size ?? 0)} />
              <StatBox
                label="New file"
                value={result ? formatBytes(result.blob.size) : '—'}
                tone="mint"
              />
            </StatRow>

            {result ? (
              <>
                <DownloadResult
                  blob={result.blob}
                  filename={result.name}
                  label="Download PDF with attachments"
                />
                <p className="font-mono text-[11px] text-ink-600">{result.name}</p>
              </>
            ) : (
              <p className="text-sm text-ink-600">
                Add a PDF and at least one file, then download the combined document.
              </p>
            )}

            <Note>
              The files are packed into the PDF itself, so the copy you download carries them
              everywhere it goes. Everything is done in this browser tab — the files are never
              uploaded.
            </Note>
          </>
        }
      />
    </div>
  )
}
