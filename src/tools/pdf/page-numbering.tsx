import { useState } from 'react'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, NumberField, readFileBytes, SelectField } from './lib/toolkit'

type FooterPosition =
  | 'bottom-centre'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-centre'
  | 'top-left'
  | 'top-right'

export default function PdfPageNumberingTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [template, setTemplate] = useState('Page {page} of {total}')
  const [fontSize, setFontSize] = useState(10)
  const [margin, setMargin] = useState(30)
  const [position, setPosition] = useState<FooterPosition>('bottom-centre')
  const [skipFirst, setSkipFirst] = useState(false)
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
      const doc = await loadPdfDocument(bytes)
      setFile({ name: incoming.name, size: incoming.size, bytes })
      void doc
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const number = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const pages = doc.getPages()
      const total = pages.length

      pages.forEach((page, index) => {
        if (skipFirst && index === 0) return
        const label = template
          .replace(/\{page\}/g, String(index + 1))
          .replace(/\{total\}/g, String(total))
        if (!label) return
        const width = font.widthOfTextAtSize(label, fontSize)
        const pageWidth = page.getWidth()
        const pageHeight = page.getHeight()

        let x = margin
        let y = margin
        if (position === 'bottom-centre') x = (pageWidth - width) / 2
        else if (position === 'bottom-right') x = pageWidth - width - margin
        else if (position === 'top-centre') {
          x = (pageWidth - width) / 2
          y = pageHeight - margin - fontSize
        } else if (position === 'top-left') y = pageHeight - margin - fontSize
        else if (position === 'top-right') {
          x = pageWidth - width - margin
          y = pageHeight - margin - fontSize
        }

        page.drawText(label, { x, y, size: fontSize, font })
      })

      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-numbered.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not add the page numbers.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to number"
        outputTitle="Numbered PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="A footer is stamped on every page."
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
              <label className="label" htmlFor="numbering-template">
                Footer text
              </label>
              <input
                id="numbering-template"
                type="text"
                className="input font-mono text-[13px]"
                value={template}
                onChange={(event) => setTemplate(event.target.value)}
              />
              <p className="hint mt-1">
                <code>{'{page}'}</code> is the page number and <code>{'{total}'}</code> is the page
                count. Any other text is printed as it is.
              </p>
            </div>
            <NumberField
              id="numbering-size"
              label="Font size (points)"
              value={fontSize}
              onChange={setFontSize}
              min={6}
              max={48}
            />
            <NumberField
              id="numbering-margin"
              label="Margin from the edge (points)"
              value={margin}
              onChange={setMargin}
              min={0}
              max={200}
            />
            <SelectField
              id="numbering-position"
              label="Position"
              value={position}
              onChange={(value) => setPosition(value as FooterPosition)}
              options={[
                { value: 'bottom-centre', label: 'Bottom centre' },
                { value: 'bottom-left', label: 'Bottom left' },
                { value: 'bottom-right', label: 'Bottom right' },
                { value: 'top-centre', label: 'Top centre' },
                { value: 'top-left', label: 'Top left' },
                { value: 'top-right', label: 'Top right' },
              ]}
            />
            <label className="flex items-start gap-2 font-display text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#171717]"
                checked={skipFirst}
                onChange={(event) => setSkipFirst(event.target.checked)}
              />
              <span>Skip the first page</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void number()} disabled={busy || !file}>
                {busy ? 'Numbering…' : 'Add page numbers'}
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
              <StatBox label="Template" value={template || '—'} tone="blue" />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download numbered PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                The footer is drawn into each page with the built-in Helvetica font.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
