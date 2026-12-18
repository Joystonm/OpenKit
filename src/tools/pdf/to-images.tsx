import { useState } from 'react'
import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, readFileBytes, SelectField } from './lib/toolkit'
import { collectPageImages, decodeImage, encodeJpeg, encodePng } from './lib/images'

interface ExportReport {
  pages: number
  pageSizes: { width: number; height: number }[]
  imagesFound: number
  imagesExported: number
  pagesWithoutImages: number[]
  failures: string[]
}

export default function PdfToImagesTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [format, setFormat] = useState('png')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<ExportReport | null>(null)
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

      const current: ExportReport = {
        pages: doc.getPageCount(),
        pageSizes: doc.getPages().map((page) => ({
          width: Math.round(page.getWidth() * 100) / 100,
          height: Math.round(page.getHeight() * 100) / 100,
        })),
        imagesFound: 0,
        imagesExported: 0,
        pagesWithoutImages: [],
        failures: [],
      }

      const zip = new JSZip()
      const baseName = file.name.replace(/\.pdf$/i, '') || 'document'
      let exported = 0

      for (let index = 0; index < doc.getPageCount(); index++) {
        const page = doc.getPage(index)
        const images = collectPageImages(doc.context, page)
        if (!images.length) {
          current.pagesWithoutImages.push(index + 1)
          continue
        }
        for (let imageIndex = 0; imageIndex < images.length; imageIndex++) {
          const image = images[imageIndex]
          current.imagesFound += 1
          const decoded = await decodeImage(doc.context, image)
          if ('reason' in decoded) {
            current.failures.push(
              `Page ${index + 1}, image ${imageIndex + 1}: ${decoded.reason}`,
            )
            continue
          }
          const bytes =
            format === 'jpeg'
              ? await encodeJpeg(decoded.pixels, decoded.width, decoded.height, 0.92)
              : await encodePng(decoded.pixels, decoded.width, decoded.height)
          if (!bytes) {
            current.failures.push(
              `Page ${index + 1}, image ${imageIndex + 1}: this browser could not encode the image.`,
            )
            continue
          }
          const extension = format === 'jpeg' ? 'jpg' : 'png'
          zip.file(`${baseName}-page-${index + 1}-image-${imageIndex + 1}.${extension}`, bytes)
          exported += 1
        }
      }

      current.imagesExported = exported

      if (!exported) {
        setReport(current)
        throw new Error(
          'No embedded image could be exported from this PDF. Every image is either unsupported or the pages hold only vector content.',
        )
      }

      const blob = await zip.generateAsync({ type: 'blob' })
      setReport(current)
      setResult({ blob, name: `${baseName}-images.zip` })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not extract images from this PDF.'))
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
        inputTitle="PDF to images"
        outputTitle="Extracted images"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Extracts every embedded image and packages them in a ZIP."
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
            <SelectField
              id="to-images-format"
              label="Image format"
              value={format}
              onChange={setFormat}
              options={[
                { value: 'png', label: 'PNG — lossless' },
                { value: 'jpeg', label: 'JPEG — smaller files' },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void convert()} disabled={busy || !file}>
                {busy ? 'Extracting…' : 'Extract images'}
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
              <StatBox label="Images found" value={report?.imagesFound ?? 0} tone="blue" />
              <StatBox label="Images exported" value={report?.imagesExported ?? 0} />
            </StatRow>
            {report ? (
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-1 font-mono text-[11px] text-ink-600">
                  {report.pageSizes.slice(0, 8).map((size, index) => (
                    <li key={index}>
                      page {index + 1}: {size.width} × {size.height} pt
                    </li>
                  ))}
                  {report.pageSizes.length > 8 && <li>…and {report.pageSizes.length - 8} more pages</li>}
                  {report.pagesWithoutImages.length > 0 && (
                    <li>Pages with no embedded image: {report.pagesWithoutImages.join(', ')}</li>
                  )}
                </ul>
                {report.failures.length > 0 && (
                  <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2">
                    <p className="font-display text-xs font-bold uppercase tracking-wider">
                      Skipped images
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
                    Download ZIP archive
                  </Button>
                )}
                <p className="text-xs leading-relaxed text-ink-600">
                  OpenKit runs entirely in your browser and has no PDF rasteriser, so it cannot
                  produce a picture of a whole page — a page made of vector text and shapes has no
                  image to pull out. What it does do is decode every image embedded in the file
                  (JPEG and Flate compressed bitmaps) and save those as PNG or JPEG.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF to list its page sizes and extract the images embedded in it.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
