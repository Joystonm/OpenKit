import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes } from './lib/toolkit'
import { type DocumentText, extractDocumentText } from './lib/text-extract'

export default function PdfTextExtractorTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [document_, setDocument] = useState<DocumentText | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setCopied(false)
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
        throwOnInvalidObject: false,
      })
      const extracted = extractDocumentText(doc)
      setDocument(extracted)
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setDocument(null)
      setError(friendlyError(caught, 'Could not read the text of that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const copyAll = async () => {
    if (!document_) return
    try {
      await navigator.clipboard.writeText(document_.text)
      setCopied(true)
    } catch {
      setError('This browser would not let the tool copy to the clipboard.')
    }
  }

  const downloadText = () => {
    if (!document_ || !file) return
    const blob = new Blob([document_.text as BlobPart], { type: 'text/plain;charset=utf-8' })
    downloadBlob(blob, `${file.name.replace(/\.pdf$/i, '') || 'document'}.txt`)
  }

  const reset = () => {
    setFile(null)
    setDocument(null)
    setError(null)
    setCopied(false)
  }

  const characters = document_?.text.length ?? 0
  const pagesWithText = document_?.pages.filter((page) => page.text.trim().length > 0).length ?? 0

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to read"
        outputTitle="Extracted text"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="The text is read from the content streams and font maps."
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
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void copyAll()} disabled={busy || !document_}>
                {copied ? 'Copied' : 'Copy all text'}
              </Button>
              <Button variant="secondary" onClick={downloadText} disabled={!document_}>
                Download .txt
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
              <StatBox label="Pages" value={document_?.pages.length ?? 0} tone="yellow" />
              <StatBox label="Pages with text" value={pagesWithText} tone="blue" />
              <StatBox label="Characters" value={characters} />
            </StatRow>
            {document_ ? (
              <div className="flex flex-col gap-3">
                {document_.warnings.map((warning) => (
                  <p
                    key={warning}
                    className="border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed"
                  >
                    {warning}
                  </p>
                ))}
                <div className="max-h-[28rem] overflow-y-auto border-2 border-ink bg-white p-3">
                  <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed">
                    {document_.text || 'No text was found in this PDF.'}
                  </pre>
                </div>
                {document_.pages.some((page) => page.annotations.length > 0) && (
                  <div className="border-2 border-ink bg-accent-blue/20 p-3">
                    <p className="font-display text-xs font-bold uppercase tracking-wider">
                      Annotation text
                    </p>
                    <ul className="mt-1 flex flex-col gap-1 text-xs">
                      {document_.pages.map((page) =>
                        page.annotations.map((note, index) => (
                          <li key={`${page.pageNumber}-${index}`}>
                            Page {page.pageNumber}: {note}
                          </li>
                        )),
                      )}
                    </ul>
                  </div>
                )}
                <p className="text-xs leading-relaxed text-ink-600">
                  The text comes from the content stream operators and each font&apos;s /ToUnicode
                  map. Fonts without a Unicode map fall back to their own encoding, and text drawn
                  as curves or as an image cannot be recovered. Reading order is approximated, so
                  columns may come out jumbled.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF to pull its text out, page by page.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
