import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  createAudioTap,
  describeMime,
  formatDuration,
  formatMeasured,
  measureVideoDuration,
  pickWebmMime,
  recordVideo,
  useObjectUrl,
} from './shared'

type Position =
  | 'top-left'
  | 'top-right'
  | 'top-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom-center'
  | 'center'
  | 'middle-left'
  | 'middle-right'

const POSITIONS: { value: Position; label: string }[] = [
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

type Kind = 'text' | 'image'

/**
 * Video Watermark — burns a text or image overlay into a video.
 *
 * The overlay is drawn onto the canvas on every recorded frame, so it becomes
 * part of the picture rather than a separate layer that can be removed.
 */
export default function VideoWatermarkTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<Kind>('text')
  const [text, setText] = useState('© OpenKit')
  const [fontSize, setFontSize] = useState(48)
  const [color, setColor] = useState('#FFFFFF')
  const [shadow, setShadow] = useState(true)
  const [opacity, setOpacity] = useState(0.8)
  const [position, setPosition] = useState<Position>('bottom-right')
  const [margin, setMargin] = useState(24)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [imageWidth, setImageWidth] = useState(20)
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const [duration, setDuration] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const url = useObjectUrl(file)

  const mime = pickWebmMime('vp9')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setResult(null)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  useEffect(() => {
    if (!imageFile) {
      setImageUrl(null)
      imageRef.current = null
      return
    }
    const objectUrl = URL.createObjectURL(imageFile)
    setImageUrl(objectUrl)
    const image = new Image()
    image.onload = () => {
      imageRef.current = image
    }
    image.src = objectUrl
    return () => URL.revokeObjectURL(objectUrl)
  }, [imageFile])

  /**
   * Draw the watermark onto the canvas.
   *
   * Position is expressed as a fraction of the canvas size so the overlay
   * keeps its proportions at any resolution.
   */
  const drawWatermark = useCallback(
    (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
      if (kind === 'text') {
        const value = text.trim()
        if (!value) return
        ctx.save()
        ctx.globalAlpha = Math.min(1, Math.max(0, opacity))
        ctx.font = `700 ${fontSize}px "Space Grotesk", Inter, sans-serif`
        ctx.textBaseline = 'top'
        ctx.fillStyle = color
        if (shadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.85)'
          ctx.shadowBlur = Math.max(2, fontSize / 8)
          ctx.shadowOffsetY = Math.max(1, fontSize / 16)
        }
        const metrics = ctx.measureText(value)
        const w = metrics.width
        const h = fontSize
        const { x, y } = anchor(position, canvas.width, canvas.height, w, h, margin)
        ctx.fillText(value, x, y)
        ctx.restore()
        return
      }

      const image = imageRef.current
      if (!image || !image.naturalWidth) return
      ctx.save()
      ctx.globalAlpha = Math.min(1, Math.max(0, opacity))
      const targetWidth = Math.max(16, Math.round((canvas.width * imageWidth) / 100))
      const targetHeight = Math.round((targetWidth * image.naturalHeight) / image.naturalWidth)
      const { x, y } = anchor(position, canvas.width, canvas.height, targetWidth, targetHeight, margin)
      ctx.drawImage(image, x, y, targetWidth, targetHeight)
      ctx.restore()
    },
    [color, fontSize, imageWidth, kind, margin, opacity, position, shadow, text],
  )

  const watermark = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the watermark cannot be applied here.')
      return
    }
    if (kind === 'text' && !text.trim()) {
      setError('Type some watermark text first.')
      return
    }
    if (kind === 'image' && !imageRef.current) {
      setError('Choose a watermark image first.')
      return
    }

    setBusy(true)
    setError(null)
    setProgress(0)
    setResult(null)

    try {
      const tap = await createAudioTap(video)
      const blob = await recordVideo({
        video,
        canvas,
        width: video.videoWidth || 640,
        height: video.videoHeight || 360,
        fps: 30,
        bitrate: Math.round(bitrateMbps * 1_000_000),
        mimeType: mime,
        audioTrack: tap.track,
        drawMode: 'fit',
        overlay: (ctx) => drawWatermark(ctx, canvas),
        onProgress: (fraction) => setProgress(fraction),
      })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not apply that watermark.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, drawWatermark, imageRef, kind, mime, text])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setProgress(0)
    setText('© OpenKit')
    setOpacity(0.8)
    setPosition('bottom-right')
    setKind('text')
  }

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle="Watermarked video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="wm-kind-label">
                Watermark type
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="wm-kind-label">
                <Button
                  size="sm"
                  variant={kind === 'text' ? 'primary' : 'default'}
                  onClick={() => setKind('text')}
                  aria-pressed={kind === 'text'}
                >
                  Text
                </Button>
                <Button
                  size="sm"
                  variant={kind === 'image' ? 'primary' : 'default'}
                  onClick={() => setKind('image')}
                  aria-pressed={kind === 'image'}
                >
                  Image
                </Button>
              </div>
            </div>

            {kind === 'text' ? (
              <>
                <div className="min-w-[180px] flex-1">
                  <label className="label" htmlFor="wm-text">
                    Watermark text
                  </label>
                  <input
                    id="wm-text"
                    className="input w-full"
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="© Your name"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="wm-size">
                    Font size ({fontSize}px)
                  </label>
                  <input
                    id="wm-size"
                    className="w-40 accent-ink"
                    type="range"
                    min={12}
                    max={200}
                    step={2}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="wm-color">
                    Colour
                  </label>
                  <input
                    id="wm-color"
                    className="h-9 w-16 border-2 border-ink"
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 pb-1">
                  <input
                    id="wm-shadow"
                    type="checkbox"
                    checked={shadow}
                    onChange={(e) => setShadow(e.target.checked)}
                  />
                  <label className="label mb-0" htmlFor="wm-shadow">
                    Drop shadow
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="min-w-[200px] flex-1">
                  <label className="label" htmlFor="wm-image">
                    Watermark image (PNG or JPEG)
                  </label>
                  <input
                    id="wm-image"
                    className="input w-full"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="wm-image-width">
                    Width ({imageWidth}% of frame)
                  </label>
                  <input
                    id="wm-image-width"
                    className="w-40 accent-ink"
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={imageWidth}
                    onChange={(e) => setImageWidth(Number(e.target.value))}
                  />
                </div>
              </>
            )}

            <div>
              <label className="label" htmlFor="wm-opacity">
                Opacity ({Math.round(opacity * 100)}%)
              </label>
              <input
                id="wm-opacity"
                className="w-40 accent-ink"
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="wm-position">
                Position
              </label>
              <select
                id="wm-position"
                className="select w-44"
                value={position}
                onChange={(e) => setPosition(e.target.value as Position)}
              >
                {POSITIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="wm-margin">
                Margin ({margin}px)
              </label>
              <input
                id="wm-margin"
                className="w-32 accent-ink"
                type="range"
                min={0}
                max={200}
                step={2}
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="wm-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="wm-bitrate"
                className="w-40 accent-ink"
                type="range"
                min={0.2}
                max={20}
                step={0.2}
                value={bitrateMbps}
                onChange={(e) => setBitrateMbps(Number(e.target.value))}
              />
            </div>
          </div>
          {kind === 'image' && imageUrl && (
            <img
              src={imageUrl}
              alt="Watermark preview"
              className="max-h-24 border-2 border-ink bg-white"
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="The watermark is burned into the picture"
          />
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              className="max-h-[240px] w-full border-2 border-ink bg-black"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void watermark()} disabled={!file || busy || !mime}>
              {busy ? 'Applying…' : 'Apply watermark'}
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            )}
          </div>
          {busy && (
            <div
              className="h-3 w-full border-2 border-ink bg-white"
              role="progressbar"
              aria-valuenow={Math.round(progress * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Watermark progress"
            >
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {result ? (
            <>
              <StatRow>
                <StatBox label="Source length" value={formatDuration(duration)} tone="yellow" />
                <StatBox label="Output length" value={formatMeasured(result.duration)} tone="blue" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="coral" />
                <StatBox label="Format" value={describeMime(result.mime)} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox
                  label="Watermark"
                  value={kind === 'text' ? text.trim() || '—' : 'Image'}
                  tone="yellow"
                />
              </StatRow>
              <Button
                variant="primary"
                onClick={() => result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))}
              >
                Download .webm
              </Button>
              <p className="text-sm text-ink-600">
                The watermark is drawn onto every frame before encoding, so it is permanently part of
                the picture — it cannot be switched off later. The output is WebM (
                {describeMime(result.mime)}), because the browser can only record WebM here.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {file
                  ? 'Choose a watermark and press Apply watermark. The clip plays through once while it is recorded.'
                  : 'Choose a video to watermark.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}

/** Work out the top-left corner for a watermark at a given position. */
function anchor(
  position: Position,
  canvasWidth: number,
  canvasHeight: number,
  width: number,
  height: number,
  margin: number,
): { x: number; y: number } {
  const left = margin
  const centerX = (canvasWidth - width) / 2
  const right = canvasWidth - width - margin
  const top = margin
  const middleY = (canvasHeight - height) / 2
  const bottom = canvasHeight - height - margin

  switch (position) {
    case 'top-left':
      return { x: left, y: top }
    case 'top-center':
      return { x: centerX, y: top }
    case 'top-right':
      return { x: right, y: top }
    case 'middle-left':
      return { x: left, y: middleY }
    case 'center':
      return { x: centerX, y: middleY }
    case 'middle-right':
      return { x: right, y: middleY }
    case 'bottom-left':
      return { x: left, y: bottom }
    case 'bottom-center':
      return { x: centerX, y: bottom }
    case 'bottom-right':
    default:
      return { x: right, y: bottom }
  }
}
