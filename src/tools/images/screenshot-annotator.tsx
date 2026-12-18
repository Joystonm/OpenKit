import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { formatBytes, loadImage } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ResetButton,
  SelectField,
  SliderField,
} from './lib/workspace'
import {
  ANNOTATION_KINDS,
  countAnnotations,
  drawAnnotations,
  normaliseRect,
  type Annotation,
  type AnnotationKind,
} from './lib/annotate'

/**
 * Screenshot Annotator — draws arrows, boxes, labels and blur patches over a
 * screenshot.
 *
 * The picture never leaves the tab: the annotations are drawn on a canvas
 * that holds the decoded image, and the download is produced from that same
 * canvas.
 */

interface Point {
  x: number
  y: number
}

export default function ScreenshotAnnotatorTool(_props: ToolComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const dragStart = useRef<Point | null>(null)

  const [file, setFile] = useState<File | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [kind, setKind] = useState<AnnotationKind>('arrow')
  const [colour, setColour] = useState('#FF8066')
  const [lineWidth, setLineWidth] = useState(6)
  const [blurRadius, setBlurRadius] = useState(14)
  const [textValue, setTextValue] = useState('Look here')
  const [textSize, setTextSize] = useState(34)
  const [blurSupported, setBlurSupported] = useState(true)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [counter, setCounter] = useState(0)

  const counts = useMemo(() => countAnnotations(annotations), [annotations])

  // Load the picture.
  useEffect(() => {
    let cancelled = false
    if (!file) {
      imageRef.current = null
      setBlob(null)
      return
    }
    const url = URL.createObjectURL(file)
    void loadImage(url)
      .then((element) => {
        if (cancelled) return
        imageRef.current = element
        setAnnotations([])
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('That file could not be decoded as an image.')
      })
    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [file])

  // Check whether this browser can blur a canvas.
  useEffect(() => {
    const probe = createCanvas(4, 4)
    const ctx = probe.getContext('2d')
    setBlurSupported(Boolean(ctx && 'filter' in ctx))
  }, [])

  // Draw the picture and the annotations.
  const render = useCallback(async () => {
    const image = imageRef.current
    const canvas = canvasRef.current
    if (!image || !canvas) return

    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight

    const ctx = getContext(canvas)
    ctx.drawImage(image, 0, 0)
    drawAnnotations(ctx, image, annotations, { blurRadius })

    try {
      const result = await encodeCanvas(canvas, 'image/png')
      setBlob(result)
    } catch {
      setBlob(null)
    }
  }, [annotations, blurRadius])

  useEffect(() => {
    void render()
  }, [render])

  const toImagePoint = useCallback((event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current
    const image = imageRef.current
    if (!canvas || !image) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const scaleX = image.naturalWidth / rect.width
    const scaleY = image.naturalHeight / rect.height
    return {
      x: Math.round((event.clientX - rect.left) * scaleX),
      y: Math.round((event.clientY - rect.top) * scaleY),
    }
  }, [])

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const image = imageRef.current
      if (!image) return
      const point = toImagePoint(event)

      if (kind === 'text') {
        const label = textValue.trim()
        if (!label) return
        setAnnotations((current) => [
          ...current,
          {
            id: `text-${current.length}-${counter}`,
            kind: 'text',
            x: point.x,
            y: point.y,
            text: label,
            colour,
            size: textSize,
          },
        ])
        setCounter((value) => value + 1)
        return
      }

      dragStart.current = point
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [colour, counter, kind, textSize, textValue, toImagePoint],
  )

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const start = dragStart.current
      const image = imageRef.current
      if (!start || !image) return
      const point = toImagePoint(event)
      const canvas = canvasRef.current
      if (!canvas) return

      // Draw the shape being dragged as a preview.
      const ctx = getContext(canvas)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0)

      const preview = buildPreview(kind, start, point, colour, lineWidth, blurRadius, textValue, textSize)
      if (preview) drawAnnotations(ctx, image, [preview], { blurRadius })
    },
    [blurRadius, colour, kind, lineWidth, textSize, textValue, toImagePoint],
  )

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const start = dragStart.current
      dragStart.current = null
      const image = imageRef.current
      if (!start || !image) return
      const point = toImagePoint(event)

      const annotation = buildPreview(
        kind,
        start,
        point,
        colour,
        lineWidth,
        blurRadius,
        textValue,
        textSize,
      )
      if (!annotation) return
      if (annotation.kind !== 'text' && annotation.kind !== 'arrow') {
        if (annotation.width < 3 && annotation.height < 3) return
      }
      setAnnotations((current) => [...current, annotation])
      setCounter((value) => value + 1)
    },
    [blurRadius, colour, kind, lineWidth, textSize, textValue, toImagePoint],
  )

  const clear = useCallback(() => {
    setAnnotations([])
    setCounter(0)
  }, [])

  const reset = useCallback(() => {
    setFile(null)
    setAnnotations([])
    setCounter(0)
    setBlob(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Screenshot and marks"
      outputTitle="Annotated image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Mark"
              value={kind}
              onChange={(value) => setKind(value as AnnotationKind)}
              options={ANNOTATION_KINDS.map((entry) => ({ value: entry.value, label: entry.label }))}
              hint={ANNOTATION_KINDS.find((entry) => entry.value === kind)?.hint}
            />
            <ColorField label="Colour" value={colour} onChange={setColour} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {kind === 'blur' ? (
              <SliderField
                label="Blur amount"
                value={blurRadius}
                onChange={setBlurRadius}
                min={2}
                max={40}
                step={1}
                format={(value) => `${value}px`}
              />
            ) : (
              <SliderField
                label="Line thickness"
                value={lineWidth}
                onChange={setLineWidth}
                min={1}
                max={24}
                step={1}
                format={(value) => `${value}px`}
              />
            )}
            {kind === 'text' && (
              <SliderField
                label="Text size"
                value={textSize}
                onChange={setTextSize}
                min={12}
                max={96}
                step={2}
                format={(value) => `${value}px`}
              />
            )}
          </div>
          {kind === 'text' && (
            <div>
              <label className="label" htmlFor="annotate-text">
                Label text
              </label>
              <input
                id="annotate-text"
                className="input"
                value={textValue}
                onChange={(event) => setTextValue(event.target.value)}
                placeholder="Look here"
              />
            </div>
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop a screenshot here"
            hint="or click to browse"
          />

          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono text-ink-600">{file.name}</span>
              <ResetButton onReset={reset} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={clear} disabled={annotations.length === 0}>
              Clear all marks
            </Button>
          </div>

          {kind === 'blur' && !blurSupported && (
            <ErrorState message="This browser cannot blur a canvas, so blur marks are drawn without the blur." />
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Marks" value={annotations.length} tone="yellow" />
            <StatBox label="Arrows" value={counts.arrow} tone="blue" />
            <StatBox label="Boxes" value={counts.rect + counts.blur} tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          <div className="border-2 border-ink bg-card p-2">
            <canvas
              ref={canvasRef}
              className="max-h-[460px] w-full cursor-crosshair touch-none object-contain"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
            {!file && (
              <p className="px-2 py-6 text-center text-sm text-ink-400">
                Add a screenshot and draw on it.
              </p>
            )}
          </div>

          <DownloadBlobButton
            blob={blob}
            filename={file ? `${file.name.replace(/\.[^.]+$/, '')}-annotated.png` : 'annotated.png'}
            label="Download the annotated image"
          />

          <p className="hint">
            Drag on the picture to add a mark. Blur patches are drawn by the browser itself, and
            the download is a flat PNG, so nothing about the original file is changed.
          </p>
        </>
      }
    />
  )
}

/** Build the annotation for a drag or a click. */
function buildPreview(
  kind: AnnotationKind,
  start: Point,
  end: Point,
  colour: string,
  lineWidth: number,
  blurRadius: number,
  textValue: string,
  textSize: number,
): Annotation | null {
  if (kind === 'arrow') {
    return {
      id: 'draft',
      kind: 'arrow',
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      colour,
      width: lineWidth,
    }
  }

  if (kind === 'rect') {
    const rect = normaliseRect(start.x, start.y, end.x, end.y)
    return {
      id: 'draft',
      kind: 'rect',
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      colour,
      lineWidth,
    }
  }

  if (kind === 'blur') {
    const rect = normaliseRect(start.x, start.y, end.x, end.y)
    return {
      id: 'draft',
      kind: 'blur',
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      radius: blurRadius,
    }
  }

  if (kind === 'text') {
    if (!textValue.trim()) return null
    return {
      id: 'draft',
      kind: 'text',
      x: start.x,
      y: start.y,
      text: textValue.trim(),
      colour,
      size: textSize,
    }
  }

  return null
}
