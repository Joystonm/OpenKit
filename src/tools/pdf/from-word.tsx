import { useState } from 'react'
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, readFileBytes } from './lib/toolkit'
import { parseDocx } from './lib/docx-parse'

interface Fonts {
  regular: PDFFont
  bold: PDFFont
  italic: PDFFont
  boldItalic: PDFFont
}

/** Replace anything the standard PDF fonts cannot encode. */
function sanitise(text: string): string {
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
}

export default function WordToPdfTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)
  const [stats, setStats] = useState<{ paragraphs: number; pages: number } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    setStats(null)
    try {
      const bytes = await readFileBytes(incoming)
      const parsed = await parseDocx(bytes)
      setFile({ name: incoming.name, size: incoming.size, bytes })
      setStats({ paragraphs: parsed.paragraphs.length, pages: 0 })
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that Word document.'))
    } finally {
      setBusy(false)
    }
  }

  const convert = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const parsed = await parseDocx(file.bytes)
      const doc = await PDFDocument.create()
      const fonts: Fonts = {
        regular: await doc.embedFont(StandardFonts.Helvetica),
        bold: await doc.embedFont(StandardFonts.HelveticaBold),
        italic: await doc.embedFont(StandardFonts.HelveticaOblique),
        boldItalic: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
      }

      const pageWidth = parsed.pageWidthTwips / 20
      const pageHeight = parsed.pageHeightTwips / 20
      const marginLeft = parsed.margins.left / 20
      const marginRight = parsed.margins.right / 20
      const marginTop = parsed.margins.top / 20
      const marginBottom = parsed.margins.bottom / 20
      const maxWidth = Math.max(40, pageWidth - marginLeft - marginRight)
      const bottom = marginBottom

      let page: PDFPage = doc.addPage([pageWidth, pageHeight])
      let y = pageHeight - marginTop

      const newPage = () => {
        page = doc.addPage([pageWidth, pageHeight])
        y = pageHeight - marginTop
      }

      for (const paragraph of parsed.paragraphs) {
        const heading = paragraph.heading
        const size = heading === 1 ? 16 : heading === 2 ? 13 : 11
        const font = paragraph.bold
          ? paragraph.italic
            ? fonts.boldItalic
            : fonts.bold
          : paragraph.italic
            ? fonts.italic
            : fonts.regular
        const lineHeight = size * 1.35

        const lines = paragraph.text.split('\n')
        for (const line of lines) {
          const words = sanitise(line).split(/\s+/).filter((word) => word.length > 0)
          if (!words.length) {
            y -= lineHeight
            if (y < bottom) newPage()
            continue
          }

          // Break the paragraph into lines that fit the text column.
          const wrapped: string[] = []
          let currentLine: string[] = []
          for (const word of words) {
            const candidate = [...currentLine, word]
            if (
              currentLine.length &&
              font.widthOfTextAtSize(candidate.join(' '), size) > maxWidth
            ) {
              wrapped.push(currentLine.join(' '))
              currentLine = [word]
            } else {
              currentLine = candidate
            }
          }
          if (currentLine.length) wrapped.push(currentLine.join(' '))

          // Draw each wrapped line as a single text run, so the words stay
          // selectable and copyable in the resulting PDF.
          for (const lineText of wrapped) {
            if (y - lineHeight < bottom) newPage()
            page.drawText(lineText, {
              x: marginLeft,
              y: y - size * 0.85,
              size,
              font,
            })
            y -= lineHeight
          }
        }
      }

      const bytes = await doc.save()
      setStats({ paragraphs: parsed.paragraphs.length, pages: doc.getPageCount() })
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.docx$/i, '') || 'document'}.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not convert this document to PDF.'))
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
        inputTitle="Word document"
        outputTitle="PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              label="Drop a .docx file"
              hint="Paragraphs are laid out on A4 or the document's own page size."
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
                {busy ? 'Converting…' : 'Convert to PDF'}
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
              <StatBox label="Paragraphs" value={stats?.paragraphs ?? 0} tone="yellow" />
              <StatBox label="Pages" value={stats?.pages ?? 0} tone="blue" />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Convert a Word document and the paragraphs are laid out across pages here.
              </p>
            )}
            <p className="mt-3 border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed">
              Only the text is carried over. Headings, bold and italic runs are kept; images,
              tables, lists, headers and footers are not reproduced. The PDF uses the built-in
              Helvetica font, so characters outside the Latin-1 range are written as a question
              mark.
            </p>
          </>
        }
      />
    </div>
  )
}
