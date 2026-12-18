import { useState } from 'react'
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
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
  encodeJpeg,
  isImageMask,
  replaceImageObject,
} from './lib/images'

interface CompressReport {
  imagesFound: number
  imagesReencoded: number
  imagesSkipped: number
  imageBytesSaved: number
  pagesWithoutImages: number[]
  failures: string[]
  originalSize: number
  newSize: number
}

const QUALITY_OPTIONS = [
  { value: '0.4', label: 'Low — smallest file' },
  { value: '0.6', label: 'Medium — balanced' },
  { value: '0.8', label: 'High — best quality' },
]

export default function PdfCompressorTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [reencode, setReencode] = useState(true)
  const [quality, setQuality] = useState('0.6')
  const [stripMetadata, setStripMetadata] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<CompressReport | null>(null)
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

  const compress = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const source = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })

      const current: CompressReport = {
        imagesFound: 0,
        imagesReencoded: 0,
        imagesSkipped: 0,
        imageBytesSaved: 0,
        pagesWithoutImages: [],
        failures: [],
        originalSize: file.size,
        newSize: 0,
      }

      if (reencode) {
        const seen = new Set<string>()
        const jpegQuality = Number(quality) || 0.6
        for (let index = 0; index < source.getPageCount(); index++) {
          const page = source.getPage(index)
          const images = collectPageImages(source.context, page)
          if (!images.length) current.pagesWithoutImages.push(index + 1)
          for (const image of images) {
            const key = image.ref.toString()
            if (seen.has(key)) continue
            seen.add(key)
            current.imagesFound += 1

            if (isImageMask(image)) {
              current.imagesSkipped += 1
              continue
            }

            const decoded = await decodeImage(source.context, image)
            if ('reason' in decoded) {
              current.failures.push(`Page ${index + 1}: ${decoded.reason}`)
              continue
            }

            const originalBytes = image.stream.getContentsSize()
            const jpeg = await encodeJpeg(decoded.pixels, decoded.width, decoded.height, jpegQuality)
            if (!jpeg) {
              current.failures.push(
                `Page ${index + 1}: this browser cannot encode JPEG images, so the image was left untouched.`,
              )
              continue
            }
            if (jpeg.length >= originalBytes) {
              current.imagesSkipped += 1
              continue
            }

            replaceImageObject(source.context, image, {
              contents: jpeg,
              colorSpace: undefined,
              bitsPerComponent: 8,
              filter: 'DCTDecode',
            })
            current.imagesReencoded += 1
            current.imageBytesSaved += originalBytes - jpeg.length
          }
        }
      }

      // Rewriting the pages into a fresh document drops orphaned objects and
      // duplicated resources that the original file may have carried.
      const output = await PDFDocument.create()
      const copied = await output.copyPages(source, source.getPageIndices())
      for (const page of copied) output.addPage(page)

      if (stripMetadata) {
        const infoRef = output.context.trailerInfo.Info
        const info = infoRef ? output.context.lookupMaybe(infoRef, PDFDict) : undefined
        if (info) {
          for (const key of [
            'Title',
            'Author',
            'Subject',
            'Keywords',
            'Creator',
            'Producer',
            'CreationDate',
            'ModDate',
          ]) {
            info.delete(PDFName.of(key))
          }
        }
      }

      const bytes = await output.save()
      current.newSize = bytes.length
      setReport(current)
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-compressed.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not compress this PDF.'))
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

  const savedPercent = report && report.originalSize > 0
    ? Math.round(((report.originalSize - report.newSize) / report.originalSize) * 100)
    : 0

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to compress"
        outputTitle="Compression report"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Rewrites the file and re-encodes embedded images as JPEG."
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
            <label className="flex items-start gap-2 font-display text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#171717]"
                checked={reencode}
                onChange={(event) => setReencode(event.target.checked)}
              />
              <span>Re-encode embedded images as JPEG</span>
            </label>
            {reencode && (
              <div className="min-w-0">
                <label className="label" htmlFor="compress-quality">
                  JPEG quality
                </label>
                <select
                  id="compress-quality"
                  className="select"
                  value={quality}
                  onChange={(event) => setQuality(event.target.value)}
                >
                  {QUALITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="flex items-start gap-2 font-display text-xs font-bold uppercase tracking-wider">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#171717]"
                checked={stripMetadata}
                onChange={(event) => setStripMetadata(event.target.checked)}
              />
              <span>Strip document metadata</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void compress()} disabled={busy || !file}>
                {busy ? 'Compressing…' : 'Compress PDF'}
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
              <StatBox label="Original" value={report ? formatBytes(report.originalSize) : '—'} tone="yellow" />
              <StatBox label="New size" value={report ? formatBytes(report.newSize) : '—'} tone="blue" />
              <StatBox
                label="Saved"
                value={report ? `${savedPercent >= 0 ? '' : '+'}${Math.abs(savedPercent)}%` : '—'}
              />
            </StatRow>
            {report ? (
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-1 font-mono text-[11px] text-ink-600">
                  <li>Images found: {report.imagesFound}</li>
                  <li>Re-encoded as JPEG: {report.imagesReencoded}</li>
                  <li>Left alone (already smaller): {report.imagesSkipped}</li>
                  <li>Image bytes saved: {formatBytes(report.imageBytesSaved)}</li>
                  {report.pagesWithoutImages.length > 0 && (
                    <li>
                      Pages with no extractable images: {report.pagesWithoutImages.join(', ')}
                    </li>
                  )}
                </ul>
                {report.failures.length > 0 && (
                  <div className="border-2 border-ink bg-accent-yellow/40 px-3 py-2">
                    <p className="font-display text-xs font-bold uppercase tracking-wider">
                      Not compressed
                    </p>
                    <ul className="mt-1 flex flex-col gap-1 text-xs">
                      {report.failures.map((failure) => (
                        <li key={failure}>{failure}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <Button variant="primary" onClick={() => downloadBlob(result!.blob, result!.name)}>
                  Download compressed PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result?.name} · {formatBytes(result?.blob.size ?? 0)}
                </p>
                <p className="text-xs leading-relaxed text-ink-600">
                  This tool re-encodes embedded raster images as JPEG and rewrites the file so
                  orphaned objects and duplicate resources are dropped. Vector text, vector
                  graphics and fonts are copied through unchanged — a PDF made only of vectors
                  usually gets a little smaller, not a lot.
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Load a PDF and compress it. The report lists every image that was re-encoded and
                every page that holds no extractable image.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
