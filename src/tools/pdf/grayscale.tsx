import { useState } from 'react'
import { PDFDocument, PDFName } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, readFileBytes } from './lib/toolkit'
import {
  collectPageImages,
  decodeImage,
  deflate,
  isImageMask,
  replaceImageObject,
  toGrayscaleSamples,
} from './lib/images'

interface GrayReport {
  pages: number
  imagesFound: number
  imagesConverted: number
  pagesWithoutImages: number[]
  failures: string[]
}

export default function PdfGrayscaleTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<GrayReport | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setResult(null)
    setReport(null)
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

  const convert = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })

      const current: GrayReport = {
        pages: doc.getPageCount(),
        imagesFound: 0,
        imagesConverted: 0,
        pagesWithoutImages: [],
        failures: [],
      }

      const seen = new Set<string>()
      for (let index = 0; index < doc.getPageCount(); index++) {
        const page = doc.getPage(index)
        const images = collectPageImages(doc.context, page)
        if (!images.length) {
          current.pagesWithoutImages.push(index + 1)
          continue
        }
        for (const image of images) {
          const key = image.ref.toString()
          if (seen.has(key)) continue
          seen.add(key)
          current.imagesFound += 1

          if (isImageMask(image)) {
            current.failures.push(`Page ${index + 1}: stencil masks are left untouched.`)
            continue
          }

          const decoded = await decodeImage(doc.context, image)
          if ('reason' in decoded) {
            current.failures.push(`Page ${index + 1}: ${decoded.reason}`)
            continue
          }

          const gray = toGrayscaleSamples(decoded.pixels)
          const compressed = await deflate(gray)
          if (!compressed) {
            current.failures.push(
              `Page ${index + 1}: this browser cannot compress the image data, so it was left as it is.`,
            )
            continue
          }

          replaceImageObject(doc.context, image, {
            contents: compressed,
            colorSpace: PDFName.of('DeviceGray'),
            bitsPerComponent: 8,
            filter: 'FlateDecode',
          })
          current.imagesConverted += 1
        }
      }

      const bytes = await doc.save()
      setReport(current)
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-grayscale.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not convert this PDF to grayscale.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setReport(null)
    setResult(null)
    setError(null)
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to gray"
        outputTitle="Grayscale report"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Every embedded picture is converted to gray."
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
                {busy ? 'Converting…' : 'Convert to grayscale'}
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
              <StatBox label="Pages" value={report?.pages ?? 0} tone="yellow" />
              <StatBox label="Images converted" value={report?.imagesConverted ?? 0} tone="blue" />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {report ? (
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-1 font-mono text-[11px] text-ink-600">
                  <li>Images found: {report.imagesFound}</li>
                  {report.pagesWithoutImages.length > 0 && (
                    <li>Pages with no embedded image: {report.pagesWithoutImages.join(', ')}</li>
                  )}
                </ul>
                {report.failures.length > 0 && (
                  <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2">
                    <p className="font-display text-xs font-bold uppercase tracking-wider">
                      Left as they were
                    </p>
                    <ul className="mt-1 flex flex-col gap-1 text-xs">
                      {report.failures.map((failure) => (
                        <li key={failure}>{failure}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result && (
                  <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                    Download grayscale PDF
                  </Button>
                )}
                <p className="text-xs leading-relaxed text-ink-600">
                  This converts the pictures embedded in the document to gray. Text, vector shapes
                  and other vector graphics are untouched, so a page of vector text stays black on
                  white — pages with no embedded image are listed above.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF to convert its embedded images to grayscale.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
