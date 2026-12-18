import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import {
  friendlyError,
  PAGE_SIZES,
  readFileBytes,
  SelectField,
} from './lib/toolkit'

interface ImageEntry {
  id: string
  name: string
  size: number
  bytes: Uint8Array
  kind: 'png' | 'jpg'
  width: number
  height: number
}

let imageCounter = 0

/** The largest page size PDF allows (200 inches in points). */
const MAX_DIMENSION = 14400

function detectKind(bytes: Uint8Array): 'png' | 'jpg' | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e) return 'png'
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  return null
}

/** Read the pixel size out of a PNG or JPEG header. */
function readPixelSize(bytes: Uint8Array, kind: 'png' | 'jpg'): { width: number; height: number } | null {
  if (kind === 'png') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    if (bytes.length < 24) return null
    return { width: view.getUint32(16), height: view.getUint32(20) }
  }
  let offset = 2
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6]
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8]
      return { width, height }
    }
    offset += 2 + length
  }
  return null
}

export default function ImagesToPdfTool({ tool }: ToolComponentProps) {
  const [images, setImages] = useState<ImageEntry[]>([])
  const [pageSize, setPageSize] = useState('a4')
  const [orientation, setOrientation] = useState('portrait')
  const [margin, setMargin] = useState(24)
  const [dpi, setDpi] = useState(96)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const addFiles = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    setError(null)
    try {
      const loaded: ImageEntry[] = []
      for (const file of files) {
        const bytes = await readFileBytes(file)
        const kind = detectKind(bytes)
        if (!kind) {
          throw new Error(`${file.name} is not a PNG or JPEG image.`)
        }
        const size = readPixelSize(bytes, kind)
        if (!size) {
          throw new Error(`${file.name} has a header this tool could not read.`)
        }
        imageCounter += 1
        loaded.push({
          id: `image-${imageCounter}`,
          name: file.name,
          size: file.size,
          bytes,
          kind,
          width: size.width,
          height: size.height,
        })
      }
      setImages((previous) => [...previous, ...loaded])
      setResult(null)
    } catch (caught) {
      setError(friendlyError(caught, 'Could not read one of the images.'))
    } finally {
      setBusy(false)
    }
  }

  const move = (index: number, delta: number) => {
    setImages((previous) => {
      const target = index + delta
      if (target < 0 || target >= previous.length) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const build = async () => {
    if (!images.length) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      const size = PAGE_SIZES[pageSize] ?? PAGE_SIZES.a4
      const landscape = orientation === 'landscape'

      for (const entry of images) {
        const embedded =
          entry.kind === 'png' ? await doc.embedPng(entry.bytes) : await doc.embedJpg(entry.bytes)
        const naturalWidth = (entry.width / dpi) * 72
        const naturalHeight = (entry.height / dpi) * 72

        let pageWidth: number
        let pageHeight: number
        let drawWidth: number
        let drawHeight: number
        let x: number
        let y: number

        if (pageSize === 'fit') {
          pageWidth = Math.min(MAX_DIMENSION, naturalWidth + margin * 2)
          pageHeight = Math.min(MAX_DIMENSION, naturalHeight + margin * 2)
          drawWidth = Math.min(naturalWidth, pageWidth - margin * 2)
          drawHeight = Math.min(naturalHeight, pageHeight - margin * 2)
          x = (pageWidth - drawWidth) / 2
          y = (pageHeight - drawHeight) / 2
        } else {
          pageWidth = landscape ? size.height : size.width
          pageHeight = landscape ? size.width : size.height
          const availableWidth = Math.max(1, pageWidth - margin * 2)
          const availableHeight = Math.max(1, pageHeight - margin * 2)
          const scale = Math.min(
            availableWidth / naturalWidth,
            availableHeight / naturalHeight,
          )
          drawWidth = naturalWidth * scale
          drawHeight = naturalHeight * scale
          x = (pageWidth - drawWidth) / 2
          y = (pageHeight - drawHeight) / 2
        }

        const page = doc.addPage([pageWidth, pageHeight])
        page.drawImage(embedded, {
          x,
          y,
          width: drawWidth,
          height: drawHeight,
        })
      }

      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: 'images.pdf',
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not build the PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setImages([])
    setResult(null)
    setError(null)
  }

  const totalSize = images.reduce((sum, image) => sum + image.size, 0)

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Images"
        outputTitle="PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void addFiles(files)}
              accept="image/png,image/jpeg"
              multiple
              label="Drop PNG or JPEG images"
              hint="Each image becomes one page, in the order shown."
              disabled={busy}
            />
            {images.length > 0 && (
              <ol className="flex flex-col gap-2">
                {images.map((image, index) => (
                  <li
                    key={image.id}
                    className="flex items-center gap-2 border-2 border-ink bg-white px-2 py-1.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink bg-accent-yellow font-display text-[11px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-xs font-bold">
                        {image.name}
                      </span>
                      <span className="block font-mono text-[11px] text-ink-600">
                        {image.width} × {image.height} px · {formatBytes(image.size)}
                      </span>
                    </span>
                    <IconButton
                      label={`Move ${image.name} up`}
                      variant="ghost"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                    >
                      ↑
                    </IconButton>
                    <IconButton
                      label={`Move ${image.name} down`}
                      variant="ghost"
                      onClick={() => move(index, 1)}
                      disabled={index === images.length - 1}
                    >
                      ↓
                    </IconButton>
                    <IconButton
                      label={`Remove ${image.name}`}
                      variant="ghost"
                      onClick={() =>
                        setImages((previous) => previous.filter((item) => item.id !== image.id))
                      }
                    >
                      ✕
                    </IconButton>
                  </li>
                ))}
              </ol>
            )}
            <SelectField
              id="images-page-size"
              label="Page size"
              value={pageSize}
              onChange={setPageSize}
              options={[
                { value: 'a4', label: 'A4' },
                { value: 'letter', label: 'Letter' },
                { value: 'legal', label: 'Legal' },
                { value: 'a3', label: 'A3' },
                { value: 'a5', label: 'A5' },
                { value: 'fit', label: 'Fit to image (page follows the picture)' },
              ]}
            />
            {pageSize !== 'fit' && (
              <SelectField
                id="images-orientation"
                label="Orientation"
                value={orientation}
                onChange={setOrientation}
                options={[
                  { value: 'portrait', label: 'Portrait' },
                  { value: 'landscape', label: 'Landscape' },
                ]}
              />
            )}
            <div className="min-w-0">
              <label className="label" htmlFor="images-margin">
                Margin (points)
              </label>
              <input
                id="images-margin"
                type="number"
                min={0}
                max={200}
                className="input"
                value={margin}
                onChange={(event) => setMargin(Math.max(0, Number(event.target.value) || 0))}
              />
              <p className="hint mt-1">1 point is 1/72 inch. 24 points is about 8 mm.</p>
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="images-dpi">
                Image resolution (DPI)
              </label>
              <input
                id="images-dpi"
                type="number"
                min={36}
                max={1200}
                className="input"
                value={dpi}
                onChange={(event) => setDpi(Math.min(1200, Math.max(36, Number(event.target.value) || 96)))}
              />
              <p className="hint mt-1">
                Used to turn pixels into physical size: pixels ÷ DPI × 72 = points.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void build()} disabled={busy || images.length === 0}>
                {busy ? 'Building…' : 'Create PDF'}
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
              <StatBox label="Images" value={images.length} tone="yellow" />
              <StatBox label="Pages" value={images.length} tone="blue" />
              <StatBox label="Total size" value={formatBytes(totalSize)} />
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
                Add images, pick a page size and margin, then create the PDF. Each image is scaled to
                fit the page without distortion.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
