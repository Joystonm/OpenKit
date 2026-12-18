import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import { friendlyError, loadPdfDocument, NumberField, readFileBytes, SelectField } from './lib/toolkit'

type CropPreset = 'custom' | 'margin' | 'square' | 'half'

interface PageSize {
  width: number
  height: number
}

export default function PdfCropperTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [pageSize, setPageSize] = useState<PageSize | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [preset, setPreset] = useState<CropPreset>('margin')
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const [marginAmount, setMarginAmount] = useState(18)
  const [applyTo, setApplyTo] = useState('all')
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
      const pages = doc.getPages()
      const first = pages[0]
      const size = first
        ? { width: first.getWidth(), height: first.getHeight() }
        : { width: 0, height: 0 }
      setPageSize(size)
      setPageCount(pages.length)
      setCrop({ x: 0, y: 0, width: size.width, height: size.height })
      setFile({ name: incoming.name, size: incoming.size, bytes })
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const applyPreset = (value: CropPreset) => {
    setPreset(value)
    if (!pageSize) return
    const { width, height } = pageSize
    if (value === 'margin') {
      const m = Math.min(marginAmount, Math.min(width, height) / 2)
      setCrop({ x: m, y: m, width: width - m * 2, height: height - m * 2 })
    } else if (value === 'square') {
      const side = Math.min(width, height)
      setCrop({ x: (width - side) / 2, y: (height - side) / 2, width: side, height: side })
    } else if (value === 'half') {
      setCrop({ x: 0, y: 0, width: width / 2, height: height / 2 })
    } else {
      setCrop({ x: 0, y: 0, width, height })
    }
  }

  const cropPdf = async () => {
    if (!file) return
    if (crop.width <= 0 || crop.height <= 0) {
      setError('The crop area needs a width and a height larger than zero.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const pages = doc.getPages()
      const targets =
        applyTo === 'all'
          ? pages
          : applyTo === 'first'
            ? pages.slice(0, 1)
            : pages.slice(pages.length - 1)
      for (const page of targets) {
        page.setCropBox(crop.x, crop.y, crop.width, crop.height)
      }
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-cropped.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not crop this PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setPageSize(null)
    setPageCount(0)
    setResult(null)
    setError(null)
    setCrop({ x: 0, y: 0, width: 0, height: 0 })
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to crop"
        outputTitle="Cropped PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void accept(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Crop the visible area of the pages."
              disabled={busy}
            />
            {file && (
              <div className="flex items-center justify-between gap-3 border-2 border-ink bg-accent-mint/40 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold">{file.name}</p>
                  <p className="font-mono text-[11px] text-ink-600">
                    {pageCount} page{pageCount === 1 ? '' : 's'} · {formatBytes(file.size)}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Remove
                </Button>
              </div>
            )}
            <SelectField
              id="crop-preset"
              label="Preset"
              value={preset}
              onChange={(value) => applyPreset(value as CropPreset)}
              options={[
                { value: 'margin', label: 'Trim a margin off every side' },
                { value: 'square', label: 'Centre square' },
                { value: 'half', label: 'Bottom left half' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
            {preset === 'margin' && (
              <NumberField
                id="crop-margin"
                label="Margin to trim (points)"
                value={marginAmount}
                onChange={(value) => {
                  setMarginAmount(value)
                  if (pageSize) {
                    const m = Math.min(value, Math.min(pageSize.width, pageSize.height) / 2)
                    setCrop({
                      x: m,
                      y: m,
                      width: pageSize.width - m * 2,
                      height: pageSize.height - m * 2,
                    })
                  }
                }}
                min={0}
                max={500}
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                id="crop-x"
                label="Left (x)"
                value={Math.round(crop.x * 100) / 100}
                onChange={(value) => setCrop({ ...crop, x: value })}
                min={-10000}
                max={10000}
              />
              <NumberField
                id="crop-y"
                label="Bottom (y)"
                value={Math.round(crop.y * 100) / 100}
                onChange={(value) => setCrop({ ...crop, y: value })}
                min={-10000}
                max={10000}
              />
              <NumberField
                id="crop-width"
                label="Width"
                value={Math.round(crop.width * 100) / 100}
                onChange={(value) => setCrop({ ...crop, width: value })}
                min={0}
                max={20000}
              />
              <NumberField
                id="crop-height"
                label="Height"
                value={Math.round(crop.height * 100) / 100}
                onChange={(value) => setCrop({ ...crop, height: value })}
                min={0}
                max={20000}
              />
            </div>
            <p className="text-xs leading-relaxed text-ink-600">
              Coordinates are in PDF points (1 point = 1/72 inch) and the origin is the bottom left
              corner of the page, so <span className="font-mono">y</span> grows upwards. The
              original page is{' '}
              <span className="font-mono">
                {pageSize ? `${Math.round(pageSize.width * 100) / 100} × ${Math.round(pageSize.height * 100) / 100} pt` : '—'}
              </span>
              .
            </p>
            <SelectField
              id="crop-apply"
              label="Apply to"
              value={applyTo}
              onChange={setApplyTo}
              options={[
                { value: 'all', label: 'Every page' },
                { value: 'first', label: 'First page only' },
                { value: 'last', label: 'Last page only' },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void cropPdf()} disabled={busy || !file}>
                {busy ? 'Cropping…' : 'Crop PDF'}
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
              <StatBox label="Page size" value={pageSize ? `${Math.round(pageSize.width)} × ${Math.round(pageSize.height)} pt` : '—'} tone="yellow" />
              <StatBox
                label="Crop size"
                value={crop.width ? `${Math.round(crop.width)} × ${Math.round(crop.height)} pt` : '—'}
                tone="blue"
              />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download cropped PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Cropping writes a crop box into the page. The content outside it stays in the file
                but is no longer shown or printed.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
