import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage, withExtension } from '@/utils/download'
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

type Anchor =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

const ANCHORS: Array<{ value: Anchor; label: string }> = [
  { value: 'top-left', label: 'Top left' },
  { value: 'top-center', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
  { value: 'middle-left', label: 'Middle left' },
  { value: 'center', label: 'Centre' },
  { value: 'middle-right', label: 'Middle right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-center', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
]

/** Place a box of `width` × `height` inside `canvasWidth` × `canvasHeight`. */
function placeBox(
  anchor: Anchor,
  margin: number,
  boxWidth: number,
  boxHeight: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } {
  const [vertical, horizontal] = anchor.split('-') as [string, string]
  let x = margin
  let y = margin
  if (horizontal === 'center') x = (canvasWidth - boxWidth) / 2
  else if (horizontal === 'right') x = canvasWidth - boxWidth - margin
  if (vertical === 'center') y = (canvasHeight - boxHeight) / 2
  else if (vertical === 'bottom') y = canvasHeight - boxHeight - margin
  return { x, y }
}

/** Stamp a text or image watermark onto a picture, entirely in the browser. */
export default function ImageWatermark(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [mode, setMode] = useState<'text' | 'image'>('text')
  const [text, setText] = useState('© Your Name')
  const [fontSize, setFontSize] = useState(48)
  const [colour, setColour] = useState('#ffffff')
  const [opacity, setOpacity] = useState(70)
  const [rotation, setRotation] = useState(0)
  const [anchor, setAnchor] = useState<Anchor>('bottom-right')
  const [margin, setMargin] = useState(24)
  const [shadow, setShadow] = useState(true)
  const [logo, setLogo] = useState<File | null>(null)
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [logoScale, setLogoScale] = useState(25)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!logo) {
      setLogoImg(null)
      return
    }
    const url = URL.createObjectURL(logo)
    void loadImage(url)
      .then((element) => {
        if (!cancelled) setLogoImg(element)
      })
      .catch(() => {
        if (!cancelled) {
          setLogoImg(null)
          setError('That logo file could not be decoded as an image.')
        }
      })
    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [logo])

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const canvas = createCanvas(img.naturalWidth, img.naturalHeight)
        const ctx = getContext(canvas)
        ctx.drawImage(img, 0, 0)

        ctx.save()
        ctx.globalAlpha = Math.min(1, Math.max(0, opacity / 100))

        if (mode === 'text') {
          if (!text.trim()) {
            ctx.restore()
            throw new Error('Type some watermark text before applying it.')
          }
          ctx.font = `700 ${fontSize}px "Space Grotesk", "Inter", sans-serif`
          ctx.textBaseline = 'middle'
          ctx.textAlign = 'left'
          const metrics = ctx.measureText(text)
          const boxWidth = metrics.width
          const boxHeight = fontSize * 1.4
          const position = placeBox(
            anchor,
            margin,
            boxWidth,
            boxHeight,
            canvas.width,
            canvas.height,
          )
          ctx.translate(position.x + boxWidth / 2, position.y + boxHeight / 2)
          ctx.rotate((rotation * Math.PI) / 180)
          ctx.translate(-boxWidth / 2, -boxHeight / 2)
          if (shadow) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
            ctx.shadowBlur = Math.max(2, fontSize / 8)
            ctx.shadowOffsetX = 1
            ctx.shadowOffsetY = 1
          }
          ctx.fillStyle = colour
          ctx.fillText(text, 0, boxHeight / 2)
        } else {
          if (!logoImg) {
            ctx.restore()
            throw new Error('Upload a logo image to use as the watermark.')
          }
          const targetWidth = Math.max(1, (canvas.width * logoScale) / 100)
          const ratio = logoImg.naturalWidth / logoImg.naturalHeight || 1
          const boxWidth = targetWidth
          const boxHeight = targetWidth / ratio
          const position = placeBox(
            anchor,
            margin,
            boxWidth,
            boxHeight,
            canvas.width,
            canvas.height,
          )
          ctx.translate(position.x + boxWidth / 2, position.y + boxHeight / 2)
          ctx.rotate((rotation * Math.PI) / 180)
          if (shadow) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
            ctx.shadowBlur = Math.max(2, boxWidth / 12)
          }
          ctx.drawImage(logoImg, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight)
        }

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
          setError(cause instanceof Error ? cause.message : 'The watermark could not be applied.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    img,
    mode,
    text,
    fontSize,
    colour,
    opacity,
    rotation,
    anchor,
    margin,
    shadow,
    logoImg,
    logoScale,
    format,
    quality,
  ])

  const watermarkSize = useMemo(() => {
    if (mode === 'text') return `${fontSize}px text`
    if (!logoImg || !img) return '—'
    const width = (img.naturalWidth * logoScale) / 100
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight || 1
    return `${Math.round(width)} × ${Math.round(width / ratio)} px`
  }, [mode, fontSize, logoImg, logoScale, img])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Watermarked image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === 'text' ? 'primary' : 'default'}
              aria-pressed={mode === 'text'}
              onClick={() => setMode('text')}
            >
              Text watermark
            </Button>
            <Button
              size="sm"
              variant={mode === 'image' ? 'primary' : 'default'}
              aria-pressed={mode === 'image'}
              onClick={() => setMode('image')}
            >
              Image watermark
            </Button>
          </div>

          {mode === 'text' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="watermark-text">
                  Watermark text
                </label>
                <input
                  id="watermark-text"
                  className="input"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="© Your Name"
                />
              </div>
              <SliderField
                label="Text size"
                value={fontSize}
                onChange={setFontSize}
                min={8}
                max={300}
                step={1}
                format={(value) => `${value}px`}
              />
              <ColorField label="Colour" value={colour} onChange={setColour} />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="watermark-logo">
                  Logo file
                </label>
                <input
                  id="watermark-logo"
                  type="file"
                  accept="image/*"
                  className="input"
                  onChange={(event) => setLogo(event.target.files?.[0] ?? null)}
                />
                <p className="hint mt-1">
                  {logo
                    ? `${logo.name} · ${logoImg ? `${logoImg.naturalWidth} × ${logoImg.naturalHeight}` : 'loading…'}`
                    : 'Pick a PNG logo for a transparent watermark.'}
                </p>
              </div>
              <SliderField
                label="Logo width"
                value={logoScale}
                onChange={setLogoScale}
                min={5}
                max={100}
                step={1}
                format={(value) => `${value}% of image`}
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Position"
              value={anchor}
              onChange={(value) => setAnchor(value as Anchor)}
              options={ANCHORS}
            />
            <SliderField
              label="Opacity"
              value={opacity}
              onChange={setOpacity}
              min={0}
              max={100}
              step={1}
              format={(value) => `${value}%`}
            />
            <NumberField
              label="Rotation"
              value={rotation}
              onChange={setRotation}
              min={-180}
              max={180}
              suffix="°"
            />
            <NumberField
              label="Margin"
              value={margin}
              onChange={setMargin}
              min={0}
              max={500}
              suffix="px"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={shadow}
              onChange={(event) => setShadow(event.target.checked)}
            />
            Add a drop shadow so the watermark stays readable
          </label>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop the image to watermark"
            hint="Everything is drawn on a canvas in this tab"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {img ? `${img.naturalWidth} × ${img.naturalHeight}` : '…'}
              </span>
              <ResetButton
                onReset={() => {
                  reset()
                  setLogo(null)
                  setError(null)
                }}
              />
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
              <StatBox label="Watermark" value={watermarkSize} tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Watermarked image preview"
              caption="Watermark preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'watermarked.png'}
            label="Download watermarked image"
          />
        </>
      }
    />
  )
}
