import { useRef, useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import {
  type Anchor,
  friendlyError,
  loadPdfDocument,
  NumberField,
  placeBox,
  readFileBytes,
  SelectField,
} from './lib/toolkit'

const ANCHOR_OPTIONS: { value: Anchor; label: string }[] = [
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-centre', label: 'Bottom centre' },
  { value: 'centre', label: 'Centre' },
  { value: 'top-left', label: 'Top left' },
  { value: 'top-right', label: 'Top right' },
]

const TYPE_FONTS = [
  { value: '"Segoe Script", "Bradley Hand", "Brush Script MT", cursive', label: 'Script' },
  { value: '"Comic Sans MS", "Segoe Print", cursive', label: 'Casual' },
  { value: 'Georgia, "Times New Roman", serif', label: 'Formal serif' },
  { value: '"Helvetica Neue", Arial, sans-serif', label: 'Plain' },
]

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

export default function PdfSignerTool({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null)
  const [mode, setMode] = useState<'draw' | 'type'>('draw')
  const [typed, setTyped] = useState('Your Name')
  const [typedFont, setTypedFont] = useState(TYPE_FONTS[0].value)
  const [signature, setSignature] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<Anchor>('bottom-right')
  const [signatureWidth, setSignatureWidth] = useState(160)
  const [opacity, setOpacity] = useState(1)
  const [margin, setMargin] = useState(36)
  const [target, setTarget] = useState('last')
  const [pageNumber, setPageNumber] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const startStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = pointFromEvent(event)
    context.strokeStyle = '#111111'
    context.lineWidth = 3
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(point.x, point.y)
    drawingRef.current = true
  }

  const continueStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const point = pointFromEvent(event)
    context.lineTo(point.x, point.y)
    context.stroke()
  }

  const endStroke = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const canvas = canvasRef.current
    if (canvas) setSignature(canvas.toDataURL('image/png'))
  }

  const clearPad = () => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.clearRect(0, 0, canvas.width, canvas.height)
    setSignature(null)
  }

  const renderTyped = () => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) {
      setError('This browser could not create a canvas to draw the signature.')
      return
    }
    const fontSize = 96
    context.font = `${fontSize}px ${typedFont}`
    const metrics = context.measureText(typed || ' ')
    canvas.width = Math.max(64, Math.ceil(metrics.width) + 40)
    canvas.height = Math.ceil(fontSize * 1.6)
    const second = canvas.getContext('2d')
    if (!second) return
    second.font = `${fontSize}px ${typedFont}`
    second.fillStyle = '#111111'
    second.textBaseline = 'middle'
    second.fillText(typed, 20, canvas.height / 2)
    setSignature(canvas.toDataURL('image/png'))
  }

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
      setPageNumber(doc.getPageCount())
      void doc
    } catch (caught) {
      setFile(null)
      setError(friendlyError(caught, 'Could not read that PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const sign = async () => {
    if (!file) return
    if (!signature) {
      setError('Draw or type a signature first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.load(file.bytes, {
        ignoreEncryption: false,
        updateMetadata: false,
      })
      const embedded = await doc.embedPng(dataUrlToBytes(signature))
      const pages = doc.getPages()
      if (!pages.length) throw new Error('This PDF has no pages.')

      let targets: typeof pages
      if (target === 'all') targets = pages
      else if (target === 'first') targets = pages.slice(0, 1)
      else if (target === 'last') targets = pages.slice(pages.length - 1)
      else {
        const index = Math.min(Math.max(1, pageNumber), pages.length) - 1
        targets = pages.slice(index, index + 1)
      }

      const width = signatureWidth
      const height = (width * embedded.height) / embedded.width

      for (const page of targets) {
        const { x, y } = placeBox(
          page.getWidth(),
          page.getHeight(),
          width,
          height,
          0,
          anchor,
          margin,
        )
        page.drawImage(embedded, { x, y, width, height, opacity: Math.min(1, Math.max(0, opacity)) })
      }

      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '') || 'document'}-signed.pdf`,
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Could not sign this PDF.'))
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setSignature(null)
    clearPad()
  }

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Signature"
        outputTitle="Signed PDF"
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <FileDrop
              onFiles={(files) => void acceptPdf(files)}
              accept=".pdf,application/pdf"
              label="Drop a PDF here"
              hint="The signature image is stamped onto the page."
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
              id="sign-mode"
              label="Signature style"
              value={mode}
              onChange={(value) => setMode(value as 'draw' | 'type')}
              options={[
                { value: 'draw', label: 'Draw with mouse or finger' },
                { value: 'type', label: 'Type a name' },
              ]}
            />
            {mode === 'draw' ? (
              <div className="flex flex-col gap-2">
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={220}
                  className="w-full touch-none border-2 border-ink bg-white"
                  onPointerDown={startStroke}
                  onPointerMove={continueStroke}
                  onPointerUp={endStroke}
                  onPointerLeave={endStroke}
                  aria-label="Signature drawing pad"
                />
                <Button size="sm" variant="ghost" onClick={clearPad} className="self-start">
                  Clear pad
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="min-w-0">
                  <label className="label" htmlFor="sign-text">
                    Name to sign with
                  </label>
                  <input
                    id="sign-text"
                    type="text"
                    className="input"
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                  />
                </div>
                <SelectField
                  id="sign-font"
                  label="Style"
                  value={typedFont}
                  onChange={setTypedFont}
                  options={TYPE_FONTS.map((entry) => ({ value: entry.value, label: entry.label }))}
                />
                <Button size="sm" variant="ghost" onClick={renderTyped} className="self-start">
                  Render signature
                </Button>
              </div>
            )}
            {signature && (
              <div className="border-2 border-ink bg-white p-2">
                <img
                  src={signature}
                  alt="Your signature preview"
                  className="max-h-24 w-auto"
                />
              </div>
            )}
            <SelectField
              id="sign-position"
              label="Position"
              value={anchor}
              onChange={(value) => setAnchor(value as Anchor)}
              options={ANCHOR_OPTIONS}
            />
            <NumberField
              id="sign-width"
              label="Signature width (points)"
              value={signatureWidth}
              onChange={setSignatureWidth}
              min={40}
              max={600}
            />
            <NumberField
              id="sign-opacity"
              label="Opacity (0–1)"
              value={opacity}
              onChange={setOpacity}
              min={0}
              max={1}
              step={0.05}
            />
            <NumberField
              id="sign-margin"
              label="Margin (points)"
              value={margin}
              onChange={setMargin}
              min={0}
              max={300}
            />
            <SelectField
              id="sign-target"
              label="Sign on"
              value={target}
              onChange={setTarget}
              options={[
                { value: 'last', label: 'Last page' },
                { value: 'first', label: 'First page' },
                { value: 'all', label: 'Every page' },
                { value: 'specific', label: 'A specific page' },
              ]}
            />
            {target === 'specific' && (
              <NumberField
                id="sign-page"
                label="Page number"
                value={pageNumber}
                onChange={setPageNumber}
                min={1}
                max={9999}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void sign()} disabled={busy || !file}>
                {busy ? 'Signing…' : 'Sign PDF'}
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
                label="Signature"
                value={signature ? 'Ready' : 'Missing'}
                tone="blue"
              />
              <StatBox label="Output" value={result ? formatBytes(result.blob.size) : '—'} />
            </StatRow>
            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download signed PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Draw or type a signature, choose where it goes, then sign the document.
              </p>
            )}
            <p className="mt-3 border-2 border-ink bg-accent-yellow/40 px-3 py-2 text-xs leading-relaxed">
              This places a picture of your signature on the page. It is a visual stamp only — it is
              not a cryptographic digital signature, it is not backed by a certificate, and it does
              not prove who signed the document.
            </p>
          </>
        }
      />
    </div>
  )
}
