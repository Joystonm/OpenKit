/**
 * Shared plumbing for the wave-two image tools.
 *
 * The hook in this file renders an image through a small draw function and
 * hands back a downloadable blob. Everything happens on a canvas inside this
 * browser tab — no file is ever uploaded.
 */
import { useEffect, useId, useRef, useState } from 'react'
import type { OutputType } from '@/tools/images/lib/canvas'
import { createCanvas, encodeCanvas, getContext, OUTPUT_TYPES } from '@/tools/images/lib/canvas'
import {
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from '@/tools/images/lib/workspace'

/** Draws the result onto a canvas that already has the source size. */
export type CanvasRenderer = (
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
) => void | Promise<void>

/** The pixel size the output canvas should have. */
export type CanvasSizer = (img: HTMLImageElement) => { width: number; height: number }

/** Format and quality state shared by every tool. */
export function useOutputFormat(initial: OutputType = 'png') {
  const [format, setFormat] = useState<OutputType>(initial)
  const [quality, setQuality] = useState(92)
  return { format, setFormat, quality, setQuality }
}

/** Run `render` over an image and encode the result as a blob. */
export function useCanvasPipeline({
  img,
  render,
  deps,
  format,
  quality,
  size,
}: {
  img: HTMLImageElement | null
  render: CanvasRenderer
  deps: readonly unknown[]
  format: OutputType
  quality: number
  size?: CanvasSizer
}): { blob: Blob | null; previewUrl: string | null; error: string | null } {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const previewUrl = useBlobUrl(blob)

  const renderRef = useRef(render)
  renderRef.current = render
  const sizeRef = useRef(size)
  sizeRef.current = size

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setError(null)
      return
    }

    const run = async () => {
      try {
        const target = sizeRef.current?.(img) ?? {
          width: img.naturalWidth,
          height: img.naturalHeight,
        }
        const canvas = createCanvas(target.width, target.height)
        const ctx = getContext(canvas)
        await renderRef.current(ctx, canvas, img)
        const encoded = await encodeCanvas(
          canvas,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(encoded)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(
            cause instanceof Error
              ? cause.message
              : 'The image could not be processed in this browser.',
          )
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, format, quality, ...deps])

  return { blob, previewUrl, error }
}

/** Everything a single-picture tool needs: a file, a canvas and a download. */
export interface ImagePipeline {
  file: File | null
  img: HTMLImageElement | null
  /** Object URL of the untouched source file, used for before/after views. */
  originalUrl: string | null
  fileError: string | null
  setFile: (file: File | null) => Promise<void>
  reset: () => void
  blob: Blob | null
  previewUrl: string | null
  renderError: string | null
  format: OutputType
  setFormat: (format: OutputType) => void
  quality: number
  setQuality: (quality: number) => void
}

/** A file drop wired straight into a canvas pipeline. */
export function useImagePipeline(
  render: CanvasRenderer,
  deps: readonly unknown[],
  size?: CanvasSizer,
): ImagePipeline {
  const image = useImageFile()
  const { format, setFormat, quality, setQuality } = useOutputFormat()
  const pipeline = useCanvasPipeline({
    img: image.img,
    render,
    deps,
    format,
    quality,
    size,
  })

  return {
    file: image.file,
    img: image.img,
    originalUrl: image.url,
    fileError: image.error,
    setFile: image.setFile,
    reset: image.reset,
    blob: pipeline.blob,
    previewUrl: pipeline.previewUrl,
    renderError: pipeline.error,
    format,
    setFormat,
    quality,
    setQuality,
  }
}

/** The output format and quality controls every tool shares. */
export function FormatFields({
  format,
  setFormat,
  quality,
  setQuality,
}: {
  format: OutputType
  setFormat: (format: OutputType) => void
  quality: number
  setQuality: (quality: number) => void
}) {
  return (
    <>
      <SelectField
        label="Output format"
        value={format}
        onChange={(value) => setFormat(value as OutputType)}
        options={[
          { value: 'png', label: 'PNG — lossless' },
          { value: 'jpeg', label: 'JPEG — smaller' },
          { value: 'webp', label: 'WebP — smallest' },
        ]}
      />
      {format !== 'png' && (
        <SliderField
          label="Quality"
          value={quality}
          onChange={setQuality}
          min={10}
          max={100}
          step={1}
          format={(value) => `${value}%`}
        />
      )}
    </>
  )
}

/**
 * A before/after comparison with a draggable split.
 *
 * The picture on the left of the line is the original, the picture on the right
 * is the edited copy.
 */
export function BeforeAfter({
  beforeSrc,
  afterSrc,
  beforeAlt,
  afterAlt,
  split,
  onSplit,
}: {
  beforeSrc: string
  afterSrc: string
  beforeAlt: string
  afterAlt: string
  split: number
  onSplit: (value: number) => void
}) {
  const id = useId()
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative overflow-hidden border-2 border-ink bg-card">
        <img src={beforeSrc} alt={beforeAlt} className="block w-full" />
        <img
          src={afterSrc}
          alt={afterAlt}
          className="absolute inset-0 h-full w-full"
          style={{ clipPath: `inset(0 0 0 ${split}%)` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-accent-yellow"
          style={{ left: `${split}%` }}
          aria-hidden
        />
      </div>
      <figcaption className="flex flex-col gap-2">
        <label className="label" htmlFor={id}>
          Comparison split
        </label>
        <input
          id={id}
          type="range"
          className="w-full"
          min={0}
          max={100}
          step={1}
          value={split}
          onChange={(event) => onSplit(Number(event.target.value))}
        />
        <span className="text-xs text-ink-600">
          Left of the line is the original picture, right of it is the edited copy.
        </span>
      </figcaption>
    </figure>
  )
}
