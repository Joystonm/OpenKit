import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { createCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

type Frame = 'none' | 'browser' | 'window'

/** Height of the fake title bar drawn above the picture. */
function chromeHeight(frame: Frame): number {
  if (frame === 'none') return 0
  return frame === 'browser' ? 44 : 32
}

/** Extra room the shadow needs around the window. */
const SHADOW_PADDING = 40

/** Draw a rounded rectangle path. */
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

/** Put a device frame and a nicer background around a screenshot. */
export default function ScreenshotBeautifier(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [frame, setFrame] = useState<Frame>('browser')
  const [background, setBackground] = useState('#78A9FF')
  const [secondColour, setSecondColour] = useState('#9FE3BE')
  const [gradient, setGradient] = useState(true)
  const [outerMargin, setOuterMargin] = useState(60)
  const [innerPadding, setInnerPadding] = useState(16)
  const [radius, setRadius] = useState(12)
  const [shadow, setShadow] = useState(true)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  // The exact size of the exported picture, mirroring the drawing code below.
  const framedWidth = (imageWidth: number) => {
    const margin = Math.max(0, Math.round(outerMargin))
    const pad = Math.max(0, Math.round(innerPadding))
    const shadowPad = shadow ? SHADOW_PADDING : 0
    return imageWidth + pad * 2 + margin * 2 + shadowPad * 2
  }

  const framedHeight = (imageHeight: number) => {
    const chrome = chromeHeight(frame)
    const margin = Math.max(0, Math.round(outerMargin))
    const pad = Math.max(0, Math.round(innerPadding))
    const shadowPad = shadow ? SHADOW_PADDING : 0
    return imageHeight + pad * 2 + chrome + margin * 2 + shadowPad * 2
  }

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
        const chrome = chromeHeight(frame)
        const margin = Math.max(0, Math.round(outerMargin))
        const pad = Math.max(0, Math.round(innerPadding))
        const shadowPad = shadow ? SHADOW_PADDING : 0

        const windowWidth = imageWidth + pad * 2
        const windowHeight = imageHeight + pad * 2 + chrome

        const canvas = createCanvas(
          windowWidth + margin * 2 + shadowPad * 2,
          windowHeight + margin * 2 + shadowPad * 2,
        )
        const ctx = getContext(canvas)

        // Backdrop.
        if (gradient) {
          const fill = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
          fill.addColorStop(0, background)
          fill.addColorStop(1, secondColour)
          ctx.fillStyle = fill
        } else {
          ctx.fillStyle = background
        }
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        const x = margin + shadowPad
        const y = margin + shadowPad

        // The window.
        ctx.save()
        if (shadow) {
          ctx.shadowColor = 'rgba(23, 23, 23, 0.35)'
          ctx.shadowBlur = 32
          ctx.shadowOffsetY = 12
        }
        ctx.fillStyle = '#ffffff'
        roundRect(ctx, x, y, windowWidth, windowHeight, radius)
        ctx.fill()
        ctx.restore()

        // The chrome.
        if (frame === 'browser') {
          ctx.save()
          roundRect(ctx, x, y, windowWidth, windowHeight, radius)
          ctx.clip()
          ctx.fillStyle = '#F7F5EF'
          ctx.fillRect(x, y, windowWidth, chrome)
          ctx.strokeStyle = '#D9D5CB'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(x, y + chrome)
          ctx.lineTo(x + windowWidth, y + chrome)
          ctx.stroke()
          // Address bar.
          const barWidth = Math.min(320, windowWidth * 0.5)
          ctx.fillStyle = '#ffffff'
          roundRect(ctx, x + (windowWidth - barWidth) / 2, y + 10, barWidth, chrome - 20, (chrome - 20) / 2)
          ctx.fill()
          ctx.strokeStyle = '#D9D5CB'
          ctx.lineWidth = 1
          ctx.stroke()
          ctx.restore()
        } else if (frame === 'window') {
          ctx.save()
          roundRect(ctx, x, y, windowWidth, windowHeight, radius)
          ctx.clip()
          ctx.fillStyle = '#F7F5EF'
          ctx.fillRect(x, y, windowWidth, chrome)
          const dotRadius = 6
          const dotY = y + chrome / 2
          const colours = ['#FF8066', '#FFE45C', '#9FE3BE']
          colours.forEach((colour, index) => {
            ctx.beginPath()
            ctx.fillStyle = colour
            ctx.arc(x + 18 + index * (dotRadius * 3), dotY, dotRadius, 0, Math.PI * 2)
            ctx.fill()
          })
          ctx.restore()
        }

        // The screenshot itself.
        ctx.save()
        roundRect(ctx, x, y, windowWidth, windowHeight, radius)
        ctx.clip()
        ctx.drawImage(img, x + pad, y + pad + chrome, imageWidth, imageHeight)
        ctx.restore()

        const result = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png'),
        )
        if (!result) throw new Error('The framed screenshot could not be encoded.')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The screenshot could not be framed.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, frame, background, secondColour, gradient, outerMargin, innerPadding, radius, shadow])

  return (
    <ToolShell
      inputTitle="Screenshot"
      outputTitle="Framed screenshot"
      inputAccent="blue"
      outputAccent="coral"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Device frame"
            value={frame}
            onChange={(value) => setFrame(value as Frame)}
            options={[
              { value: 'browser', label: 'Browser window' },
              { value: 'window', label: 'Desktop window' },
              { value: 'none', label: 'No frame' },
            ]}
          />
          <ColorField label="Background start" value={background} onChange={setBackground} />
          {gradient && (
            <ColorField label="Background end" value={secondColour} onChange={setSecondColour} />
          )}
          <SliderField
            label="Space around the window"
            value={outerMargin}
            onChange={setOuterMargin}
            min={0}
            max={240}
            step={4}
            format={(value) => `${value}px`}
          />
          <SliderField
            label="Padding inside the window"
            value={innerPadding}
            onChange={setInnerPadding}
            min={0}
            max={120}
            step={2}
            format={(value) => `${value}px`}
          />
          <SliderField
            label="Corner radius"
            value={radius}
            onChange={setRadius}
            min={0}
            max={80}
            step={2}
            format={(value) => `${value}px`}
          />
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={gradient}
                onChange={(event) => setGradient(event.target.checked)}
              />
              Gradient background
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={shadow}
                onChange={(event) => setShadow(event.target.checked)}
              />
              Drop shadow under the window
            </label>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop a screenshot"
            hint="The picture is framed and exported as a PNG"
          >
            {img ? (
              <img
                src={img.src}
                alt="Screenshot to beautify"
                className="max-h-[320px] max-w-full border-2 border-ink object-contain"
              />
            ) : undefined}
          </FileDrop>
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
                value={
                  blob
                    ? `${framedWidth(img.naturalWidth)} × ${framedHeight(img.naturalHeight)}`
                    : '—'
                }
                tone="coral"
              />
              <StatBox label="Frame" value={frame} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Beautified screenshot preview" caption="Framed preview" />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, 'png') : 'screenshot.png'}
            label="Download framed screenshot"
          />
        </>
      }
    />
  )
}
