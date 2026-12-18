import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes } from './lib/toolkit'
import { extractDocumentText } from './lib/text-extract'
import { buildDocx, type DocxParagraph } from './lib/docx'

export default function PdfToWordTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)
  const [stats, setStats] = useState<{ pages: number; paragraphs: number; characters: number } | null>(
    null,
  )

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    setStats(null)
    try {
      const bytes = await readFileBytes(incoming)
      const doc = await PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
        throwOnInvalidObject: false,
      })
      // Read the document once so a broken file is reported before anything else.
      extractDocumentText(doc)
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const convert = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const extracted = extractDocumentText(doc)

      const paragraphs: DocxParagraph[] = []
      let characters = 0

      for (const page of extracted.pages) {
        for (const line of page.text.split('\n')) {
          const trimmed = line.trim()
          if (!trimmed) continue
          characters += trimmed.length
          paragraphs.push({ text: trimmed })
        }
        for (const note of page.annotations) {
          characters += note.length
          paragraphs.push({ text: note, italic: true })
        }
      }

      if (!paragraphs.length) {
        throw new Error(
          'No text could be recovered from this PDF, so there is nothing to put in a Word file.',
        )
      }

      const blob = await buildDocx(paragraphs, {
        title: file.name.replace(/\.pdf$/i, '') || 'OpenKit export',
      })

      setStats({ pages: extracted.pages.length, paragraphs: paragraphs.length, characters })
      setResult({
        blob,
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}.docx`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not convert this PDF to Word.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setStats(null)
    setError(null)
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to convert"
        outputTitle="Word document"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="The text is copied into a real .docx file."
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
              <Button variant="primary" onClick={() => void convert()} disabled={busy || !file}>
                {busy ? 'Converting…' : 'Convert to Word'}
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
              <StatBox label="Pages" value={stats?.pages ?? 0} tone="yellow" />
              <StatBox label="Paragraphs" value={stats?.paragraphs ?? 0} tone="blue" />
              <StatBox label="Characters" value={stats?.characters ?? 0} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download .docx
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Convert a PDF and the text comes out as an editable Word document.
              </p>
            )}
            <p className="mt-3 border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed">
              Only the text is carried across. Images, tables, columns and the original page layout
              are not reproduced — the result is one paragraph per line of text, and annotation
              notes are added as italic paragraphs. The document is a genuine .docx package, so
              Word, Pages, LibreOffice and Google Docs all open it.
            </p>
          </>
        }
      />
    </div>
  )
}
