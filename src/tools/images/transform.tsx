import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  fillBehind,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
} from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import type { OutputType } from './lib/canvas'

/** Rotate or flip an image. */
export default function ImageTransform({ tool }: ToolComponentProps) {
  const isRotate = tool.id === 'image-rotator'
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [rotation, setRotation] = useState(90)
  const [flipH, setFlipH] = useState(false)
  const [flipV, setFlipV] = useState(false)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  // The dimensions of the result: a quarter turn swaps width and height.
  const resultSize = img
    ? isRotate && (rotation === 90 || rotation === 270)
      ? `${img.naturalHeight} × ${img.naturalWidth}`
      : `${img.naturalWidth} × ${img.naturalHeight}`
    : '—'

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setError(null)
      return
    }

    const run = async () => {
      try {
        const swap = isRotate && (rotation === 90 || rotation === 270)
        const width = swap ? img.naturalHeight : img.naturalWidth
        const height = swap ? img.naturalWidth : img.naturalHeight
        const canvas = createCanvas(width, height)
        const ctx = getContext(canvas)

        ctx.save()
        if (isRotate) {
          if (rotation === 90) {
            ctx.translate(canvas.width, 0)
            ctx.rotate(Math.PI / 2)
          } else if (rotation === 180) {
            ctx.translate(canvas.width, canvas.height)
            ctx.rotate(Math.PI)
          } else if (rotation === 270) {
            ctx.translate(0, canvas.height)
            ctx.rotate(-Math.PI / 2)
          }
        }
        if (flipH) {
          ctx.translate(canvas.width, 0)
          ctx.scale(-1, 1)
        }
        if (flipV) {
          ctx.translate(0, canvas.height)
          ctx.scale(1, -1)
        }
        ctx.drawImage(img, 0, 0)
        ctx.restore()

        // JPEG cannot store transparency, so flatten the result.
        if (format === 'jpeg') fillBehind(ctx, canvas.width, canvas.height)

        const result = await encodeCanvas(
          canvas,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be transformed.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, rotation, flipH, flipV, format, quality, isRotate])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle={isRotate ? 'Rotated image' : 'Flipped image'}
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          {isRotate ? (
            <div className="sm:col-span-2">
              <span className="label">Rotation</span>
              <div className="flex flex-wrap gap-2">
                {[90, 180, 270].map((angle) => (
                  <Button
                    key={angle}
                    size="sm"
                    variant={rotation === angle ? 'primary' : 'default'}
                    aria-pressed={rotation === angle}
                    onClick={() => setRotation(angle)}
                  >
                    {angle}°
                  </Button>
                ))}
              </div>
              <p className="hint mt-1">Rotating by 90° or 270° swaps the width and height.</p>
            </div>
          ) : (
            <div className="sm:col-span-2">
              <span className="label">Flip</span>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={flipH}
                    onChange={(event) => setFlipH(event.target.checked)}
                  />
                  Flip horizontally
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={flipV}
                    onChange={(event) => setFlipV(event.target.checked)}
                  />
                  Flip vertically
                </label>
              </div>
              <p className="hint mt-1">Tick both boxes to mirror the image on both axes.</p>
            </div>
          )}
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
            <div className="sm:col-span-3">
              <SliderField
                label="Quality"
                value={quality}
                onChange={setQuality}
                min={10}
                max={100}
                step={1}
                format={(value) => `${value}%`}
              />
            </div>
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label={isRotate ? 'Drop an image to rotate' : 'Drop an image to flip'}
            hint="The result is rendered on a canvas in this tab"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {img ? `${img.naturalWidth} × ${img.naturalHeight}` : '…'}
              </span>
              <ResetButton onReset={reset} />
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
              <StatBox
                label="Original"
                value={`${img.naturalWidth} × ${img.naturalHeight}`}
              />
              <StatBox label="Result" value={resultSize} tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Transformed image preview"
              caption={`${OUTPUT_LABELS[format]} · ${formatBytes(blob?.size ?? 0)}`}
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'image.png'}
            label="Download image"
          />
        </>
      }
    />
  )
}
