import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { describeFields, type PdfFieldInfo } from './lib/form-fields'
import {
  DownloadResult,
  FileSummary,
  friendlyError,
  loadPdfDocument,
  Note,
  readFileBytes,
} from './lib/toolkit'

/**
 * Flatten a PDF form so its answers become ordinary page content.
 *
 * This runs entirely in the browser with `pdf-lib`.
 */

export default function PdfFormFlattenerTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [fields, setFields] = useState<PdfFieldInfo[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string; count: number } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await loadPdfDocument(bytes)
      setFields(describeFields(doc))
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setFields([])
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const flatten = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await loadPdfDocument(file.bytes)
      const count = doc.getForm().getFields().length
      doc.getForm().flatten()
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-flat.pdf`,
        count,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not flatten the form.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setFields([])
    setResult(null)
    setError(null)
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF form"
        outputTitle="Flat copy"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF with a form here"
              hint="or click to browse — the file stays in your browser"
              disabled={busy}
            />
            {file && <FileSummary name={file.name} size={file.size} onClear={reset} />}

            {fields.length > 0 && (
              <div className="border-2 border-ink bg-card p-3">
                <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                  Fields on this form
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {fields.map((field) => (
                    <li
                      key={field.name}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-200 py-1 last:border-b-0"
                    >
                      <span className="min-w-0 flex-1 break-all font-mono text-[12px]">
                        {field.name}
                      </span>
                      <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                        {field.type}
                        {field.value ? ` · ${field.value}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => void flatten()}
                disabled={busy || !file || fields.length === 0}
              >
                {busy ? 'Working…' : 'Flatten the form'}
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
              <StatBox label="Fields" value={fields.length} tone="yellow" />
              <StatBox label="Flattened" value={result?.count ?? 0} tone="blue" />
              <StatBox label="Original" value={formatBytes(file?.size ?? 0)} />
              <StatBox label="Flat copy" value={result ? formatBytes(result.blob.size) : '—'} tone="mint" />
            </StatRow>

            {result ? (
              <>
                <DownloadResult blob={result.blob} filename={result.name} label="Download flat PDF" />
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF with form fields to flatten them.
              </p>
            )}

            {file && fields.length === 0 && (
              <Note tone="warn">
                No form fields were found in this PDF, so there is nothing to flatten.
              </Note>
            )}

            <Note tone="warn">
              Flattening draws the answers into the page and removes the interactive fields.
              It does not remove anything that was already in the file — the text underneath a
              form is still in the document and can be read with a text editor or a PDF editor.
            </Note>
          </>
        }
      />
    </div>
  )
}
