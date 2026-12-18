import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
} from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import type { OutputType } from './lib/canvas'

type BorderStyle = 'solid' | 'gradient' | 'dashed'

/** Trace a rounded rectangle onto a context. */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

/** Add a framed border around an image. */
export default function ImageBorderGenerator(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [style, setStyle] = useState<BorderStyle>('solid')
  const [width, setWidth] = useState(16)
  const [padding, setPadding] = useState(12)
  const [colour, setColour] = useState('#171717')
  const [secondColour, setSecondColour] = useState('#78A9FF')
  const [gradientAngle, setGradientAngle] = useState('vertical')
  const [outerRadius, setOuterRadius] = useState(0)
  const [imageRadius, setImageRadius] = useState(0)
  const [background, setBackground] = useState('#F7F5EF')
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(92)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const imageWidth = img.naturalWidth
        const imageHeight = img.naturalHeight
        const frame = width + padding
        const outWidth = imageWidth + frame * 2
        const outHeight = imageHeight + frame * 2

        const canvas = createCanvas(outWidth, outHeight)
        const ctx = getContext(canvas)

        // Backdrop behind the picture.
        ctx.fillStyle = background
        roundRect(ctx, 0, 0, outWidth, outHeight, outerRadius)
        ctx.fill()

        // The picture itself, clipped to its own rounded corners.
        ctx.save()
        roundRect(ctx, frame, frame, imageWidth, imageHeight, imageRadius)
        ctx.clip()
        ctx.drawImage(img, frame, frame, imageWidth, imageHeight)
        ctx.restore()

        // The border stroke.
        if (width > 0) {
          ctx.save()
          ctx.lineWidth = width
          if (style === 'dashed') {
            ctx.setLineDash([width * 2, width * 1.4])
          }
          if (style === 'gradient') {
            const gradient =
              gradientAngle === 'horizontal'
                ? ctx.createLinearGradient(0, 0, outWidth, 0)
                : gradientAngle === 'diagonal'
                  ? ctx.createLinearGradient(0, 0, outWidth, outHeight)
                  : ctx.createLinearGradient(0, 0, 0, outHeight)
            gradient.addColorStop(0, colour)
            gradient.addColorStop(1, secondColour)
            ctx.strokeStyle = gradient
          } else {
            ctx.strokeStyle = colour
          }
          roundRect(
            ctx,
            width / 2,
            width / 2,
            outWidth - width,
            outHeight - width,
            Math.max(0, outerRadius - width / 2),
          )
          ctx.stroke()
          ctx.restore()
        }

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
          setError(cause instanceof Error ? cause.message : 'The border could not be added.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, style, width, padding, colour, secondColour, gradientAngle, outerRadius, imageRadius, background, format, quality])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Framed image"
      inputAccent="yellow"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Border style"
            value={style}
            onChange={(value) => setStyle(value as BorderStyle)}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'gradient', label: 'Gradient' },
              { value: 'dashed', label: 'Dashed' },
            ]}
          />
          <SliderField
            label="Border width"
            value={width}
            onChange={setWidth}
            min={0}
            max={80}
            step={1}
            format={(value) => `${value}px`}
          />
          <SliderField
            label="Padding"
            value={padding}
            onChange={setPadding}
            min={0}
            max={120}
            step={1}
            format={(value) => `${value}px`}
            hint="The empty space between the picture and the border."
          />
          {style === 'gradient' ? (
            <>
              <ColorField label="Gradient start" value={colour} onChange={setColour} />
              <ColorField label="Gradient end" value={secondColour} onChange={setSecondColour} />
              <SelectField
                label="Gradient direction"
                value={gradientAngle}
                onChange={setGradientAngle}
                options={[
                  { value: 'vertical', label: 'Top to bottom' },
                  { value: 'horizontal', label: 'Left to right' },
                  { value: 'diagonal', label: 'Diagonal' },
                ]}
              />
            </>
          ) : (
            <ColorField label="Border colour" value={colour} onChange={setColour} />
          )}
          <NumberField
            label="Outer corner radius"
            value={outerRadius}
            onChange={setOuterRadius}
            min={0}
            max={400}
            suffix="px"
          />
          <NumberField
            label="Image corner radius"
            value={imageRadius}
            onChange={setImageRadius}
            min={0}
            max={400}
            suffix="px"
          />
          <ColorField label="Backdrop colour" value={background} onChange={setBackground} />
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
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to frame"
            hint="The border is drawn on a canvas in this tab"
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
              <StatBox
                label="Framed"
                value={`${img.naturalWidth + (width + padding) * 2} × ${img.naturalHeight + (width + padding) * 2}`}
                tone="blue"
              />
              <StatBox label="Border" value={`${width}px ${style}`} tone="yellow" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Framed image preview" caption="Framed preview" />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'bordered.png'}
            label="Download framed image"
          />
        </>
      }
    />
  )
}
