import { useState } from 'react'
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import {
  type Anchor,
  CheckField,
  friendlyError,
  loadPdfDocument,
  NumberField,
  placeBox,
  readFileBytes,
  SelectField,
} from './lib/toolkit'

const ANCHOR_OPTIONS: { value: Anchor; label: string }[] = [
  { value: 'centre', label: 'Centre' },
  { value: 'top-left', label: 'Top left' },
  { value: 'top-centre', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-centre', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
]

/** Convert "#rrggbb" into normalised RGB components. */
function parseHexColor(value: string): { r: number; g: number; b: number } {
  const cleaned = value.trim().replace('#', '')
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((char) => char + char)
          .join('')
      : cleaned
  const parsed = Number.parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(parsed)) return { r: 0, g: 0, b: 0 }
  return {
    r: ((parsed >> 16) & 0xff) / 255,
    g: ((parsed >> 8) & 0xff) / 255,
    b: (parsed & 0xff) / 255,
  }
}

export default function PdfWatermarkTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [mode, setMode] = useState<'text' | 'image'>('text')
  const [text, setText] = useState('CONFIDENTIAL')
  const [fontSize, setFontSize] = useState(48)
  const [bold, setBold] = useState(true)
  const [color, setColor] = useState('#888888')
  const [opacity, setOpacity] = useState(0.35)
  const [rotation, setRotation] = useState(45)
  const [anchor, setAnchor] = useState<Anchor>('centre')
  const [margin, setMargin] = useState(36)
  const [pages, setPages] = useState('all')
  const [stampFile, setStampFile] = useState<{ name: string; bytes: Uint8Array; kind: 'png' | 'jpg' } | null>(
    null,
  )
  const [stampWidth, setStampWidth] = useState(200)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const acceptPdf = async (files: File[]) => {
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

  const acceptStamp = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    try {
      const bytes = await readFileBytes(incoming)
      const isPng =
        bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e
      const isJpg =
        bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      if (!isPng && !isJpg) {
        throw new Error('The stamp image must be a PNG or JPEG file.')
      }
      setStampFile({ name: incoming.name, bytes, kind: isPng ? 'png' : 'jpg' })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not read that image.'))
    }
  }

  const apply = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })

      const rgbColor = parseHexColor(color)
      const colour = rgb(rgbColor.r, rgbColor.g, rgbColor.b)
      const alpha = Math.min(1, Math.max(0, opacity))

      let stampWidthPoints = 0
      let stampHeightPoints = 0
      const font =
        mode === 'text'
          ? await doc.embedFont(bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica)
          : null
      const stamp =
        mode === 'image'
          ? stampFile
            ? stampFile.kind === 'png'
              ? await doc.embedPng(stampFile.bytes)
              : await doc.embedJpg(stampFile.bytes)
            : null
          : null

      if (mode === 'image' && !stamp) {
        throw new Error('Choose a PNG or JPEG stamp image first.')
      }

      let boxWidth = 0
      let boxHeight = fontSize
      if (font) {
        boxWidth = font.widthOfTextAtSize(text || ' ', fontSize)
      } else if (stamp) {
        boxWidth = stampWidth
        boxHeight = (stampWidth * stamp.height) / stamp.width
        stampWidthPoints = stampWidth
        stampHeightPoints = boxHeight
      }

      const pdfPages = doc.getPages()
      const targets =
        pages === 'all'
          ? pdfPages
          : pages === 'first'
            ? pdfPages.slice(0, 1)
            : pdfPages.slice(pdfPages.length - 1)

      for (const page of targets) {
        const { x, y } = placeBox(
          page.getWidth(),
          page.getHeight(),
          boxWidth,
          boxHeight,
          rotation,
          anchor,
          margin,
        )
        if (font) {
          page.drawText(text, {
            x,
            y,
            size: fontSize,
            font,
            color: colour,
            opacity: alpha,
            rotate: degrees(rotation),
          })
        } else if (stamp) {
          page.drawImage(stamp, {
            x,
            y,
            width: stampWidthPoints,
            height: stampHeightPoints,
            opacity: alpha,
            rotate: degrees(rotation),
          })
        }
      }

      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-watermarked.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not apply the watermark.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setStampFile(null)
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="PDF to watermark"
        outputTitle="Watermarked PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void acceptPdf(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="Text or image stamps are drawn onto the pages."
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
              id="watermark-mode"
              label="Watermark type"
              value={mode}
              onChange={(value) => setMode(value as 'text' | 'image')}
              options={[
                { value: 'text', label: 'Text' },
                { value: 'image', label: 'Image' },
              ]}
            />
            {mode === 'text' ? (
              <div className="min-w-0">
                <label className="label" htmlFor="watermark-text">
                  Text
                </label>
                <input
                  id="watermark-text"
                  type="text"
                  className="input"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
                <p className="hint mt-1">
                  The built-in Helvetica font covers Latin characters only.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <FileDrop
                  onFiles={(files) => void acceptStamp(files)}
                  accept="image/png,image/jpeg"
                  label="Drop a stamp image"
                  hint="PNG or JPEG."
                  disabled={busy}
                />
                {stampFile && (
                  <p className="font-mono text-[11px] text-ink-600">Stamp: {stampFile.name}</p>
                )}
                <NumberField
                  id="watermark-stamp-width"
                  label="Stamp width (points)"
                  value={stampWidth}
                  onChange={setStampWidth}
                  min={20}
                  max={2000}
                />
              </div>
            )}
            {mode === 'text' && (
              <>
                <NumberField
                  id="watermark-size"
                  label="Font size (points)"
                  value={fontSize}
                  onChange={setFontSize}
                  min={6}
                  max={400}
                />
                <CheckField
                  id="watermark-bold"
                  label="Bold"
                  checked={bold}
                  onChange={setBold}
                />
              </>
            )}
            <div className="min-w-0">
              <label className="label" htmlFor="watermark-color">
                Colour
              </label>
              <input
                id="watermark-color"
                type="color"
                className="input h-11 p-1"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              />
            </div>
            <NumberField
              id="watermark-opacity"
              label="Opacity (0–1)"
              value={opacity}
              onChange={setOpacity}
              min={0}
              max={1}
              step={0.05}
            />
            <NumberField
              id="watermark-rotation"
              label="Rotation (degrees)"
              value={rotation}
              onChange={setRotation}
              min={-180}
              max={180}
            />
            <SelectField
              id="watermark-position"
              label="Position"
              value={anchor}
              onChange={(value) => setAnchor(value as Anchor)}
              options={ANCHOR_OPTIONS}
            />
            <NumberField
              id="watermark-margin"
              label="Margin (points)"
              value={margin}
              onChange={setMargin}
              min={0}
              max={300}
            />
            <SelectField
              id="watermark-pages"
              label="Apply to"
              value={pages}
              onChange={setPages}
              options={[
                { value: 'all', label: 'Every page' },
                { value: 'first', label: 'First page only' },
                { value: 'last', label: 'Last page only' },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void apply()} disabled={busy || !file}>
                {busy ? 'Applying…' : 'Apply watermark'}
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
              <StatBox
                label="Pages stamped"
                value={pages === 'all' ? 'All' : pages === 'first' ? 'First' : 'Last'}
                tone="blue"
              />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download watermarked PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                The stamp is drawn into the page content, so it prints and cannot be removed by
                simply deleting an annotation layer.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
