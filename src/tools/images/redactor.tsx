import { useEffect, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import { applyRedactions, type RedactMode, type Rect } from './lib/redact'

/**
 * Cover up parts of a picture.
 *
 * Drag on the picture to mark a region, then choose how it should be hidden —
 * a solid block, a blur or heavy pixelation. The regions are applied in the
 * browser and the result is a plain PNG.
 */
export default function ImageRedactorTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [mode, setMode] = useState<RedactMode>('solid')
  const [blurRadius, setBlurRadius] = useState(14)
  const [blockSize, setBlockSize] = useState(18)
  const [rects, setRects] = useState<Rect[]>([])
  const [draft, setDraft] = useState<Rect | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const imageRef = useRef<HTMLImageElement | null>(null)
  const dragStart = useRef<{ x: number; y: number } | null>(null)

  const previewUrl = useBlobUrl(blob)

  // Apply the redactions whenever the picture or the regions change.
  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        const source = createCanvas(width, height)
        const sourceCtx = getContext(source)
        sourceCtx.drawImage(img, 0, 0)
        const image = sourceCtx.getImageData(0, 0, width, height)

        applyRedactions(image.data, width, height, rects, {
          mode,
          colour: [17, 17, 17],
          blurRadius,
          blockSize,
        })

        const out = createCanvas(width, height)
        const outCtx = getContext(out)
        outCtx.putImageData(image, 0, 0)

        const result = await encodeCanvas(out, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The picture could not be redacted.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, rects, mode, blurRadius, blockSize])

  /** Turn a pointer position into picture pixels. */
  const toImagePoint = (event: React.PointerEvent): { x: number; y: number } | null => {
    const element = imageRef.current
    if (!element || !img) return null
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return null
    return {
      x: ((event.clientX - box.left) / box.width) * img.naturalWidth,
      y: ((event.clientY - box.top) / box.height) * img.naturalHeight,
    }
  }

  const handlePointerDown = (event: React.PointerEvent) => {
    const point = toImagePoint(event)
    if (!point) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStart.current = point
    setDraft({ x: point.x, y: point.y, width: 0, height: 0 })
  }

  const handlePointerMove = (event: React.PointerEvent) => {
    const start = dragStart.current
    if (!start) return
    const point = toImagePoint(event)
    if (!point) return
    setDraft({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      width: Math.abs(point.x - start.x),
      height: Math.abs(point.y - start.y),
    })
  }

  const handlePointerUp = () => {
    const current = draft
    dragStart.current = null
    setDraft(null)
    if (!current) return
    if (current.width < 4 || current.height < 4) return
    setRects((previous) => [...previous, current])
  }

  const clearAll = () => {
    setRects([])
    setDraft(null)
  }

  const shown: Rect[] = draft ? [...rects, draft] : rects

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Redacted picture"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="How to hide a region"
            value={mode}
            onChange={(value) => setMode(value as RedactMode)}
            options={[
              { value: 'solid', label: 'Solid block — nothing can be read' },
              { value: 'blur', label: 'Blur — obscures but keeps the shape' },
              { value: 'pixelate', label: 'Pixelate — heavy mosaic' },
            ]}
          />
          {mode === 'blur' && (
            <SliderField
              label="Blur radius"
              value={blurRadius}
              onChange={setBlurRadius}
              min={2}
              max={60}
              step={1}
              format={(value) => `${value}px`}
            />
          )}
          {mode === 'pixelate' && (
            <SliderField
              label="Block size"
              value={blockSize}
              onChange={setBlockSize}
              min={4}
              max={80}
              step={1}
              format={(value) => `${value}px`}
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              void setFile(files[0] ?? null)
              clearAll()
            }}
            accept="image/*"
            label="Drop a picture to redact"
            hint="Then drag on the picture below to mark the regions"
          />

          {img && (
            <div className="flex flex-col gap-2">
              <div
                className="relative inline-block touch-none select-none border-2 border-ink bg-card"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <img
                  ref={imageRef}
                  src={img.src}
                  alt="Picture to redact — drag on it to mark a region"
                  className="block max-h-[420px] max-w-full"
                  draggable={false}
                />
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden
                >
                  {shown.map((rect, index) => (
                    <rect
                      key={`${index}-${Math.round(rect.x)}-${Math.round(rect.y)}`}
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      fill="rgba(255, 228, 92, 0.35)"
                      stroke="#171717"
                      strokeWidth={Math.max(1, img.naturalWidth / 400)}
                    />
                  ))}
                </svg>
              </div>
              <p className="hint">
                Drag across the picture to mark a region. {rects.length}{' '}
                {rects.length === 1 ? 'region' : 'regions'} marked.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" size="sm" onClick={clearAll} disabled={rects.length === 0}>
                  Clear regions
                </Button>
                <ResetButton onReset={reset} />
              </div>
            </div>
          )}

          {fileError && <ErrorState message={fileError} onRetry={reset} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {img && (
            <StatRow>
              <StatBox label="Original" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox
                label="Regions"
                value={rects.length}
                tone="coral"
                hint={mode === 'solid' ? 'solid block' : mode === 'blur' ? 'blurred' : 'pixelated'}
              />
              <StatBox
                label="Mode"
                value={mode === 'solid' ? 'Solid' : mode === 'blur' ? 'Blur' : 'Pixelate'}
                tone="yellow"
              />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Redacted picture preview"
              className="max-h-[420px] w-full border-2 border-ink bg-card object-contain"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? `${file.name.replace(/\.[^.]+$/, '')}-redacted.png` : 'redacted.png'}
            label="Download redacted picture"
          />
          <p className="hint">
            A solid block removes the pixels completely, so nothing can be read back from the
            file. A blur or a mosaic hides the detail but is not a security guarantee — use the
            solid block for anything that has to stay private.
          </p>
        </>
      }
    />
  )
}
