import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { awaitNextFrame, canvasToJpeg, canvasToPng, useObjectUrl } from './video-runtime'

/** The aspect ratios the tool can crop to. */
const ASPECTS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'source', label: 'Keep source', ratio: null },
  { id: '16:9', label: '16:9 landscape', ratio: 16 / 9 },
  { id: '9:16', label: '9:16 portrait', ratio: 9 / 16 },
  { id: '1:1', label: '1:1 square', ratio: 1 },
  { id: '4:5', label: '4:5 portrait', ratio: 4 / 5 },
]

/** A crop rectangle in normalised video coordinates (0…1). */
interface CropRect {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Video Aspect Ratio Cropper — cuts a frame down to a target shape.
 *
 * The crop rectangle is dragged over the video, and the exported image is the
 * cropped region drawn from the video's own pixels, so the result is full
 * resolution rather than a scaled screenshot.
 */
export default function VideoAspectRatioCropperTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const url = useObjectUrl(file)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)

  const [aspectId, setAspectId] = useState('16:9')
  const [crop, setCrop] = useState<CropRect>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 })
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 })
  const [format, setFormat] = useState<'png' | 'jpeg'>('png')
  const [message, setMessage] = useState<string | null>(null)
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url)
    }
  }, [result])

  const aspect = ASPECTS.find((item) => item.id === aspectId) ?? ASPECTS[0]

  /** Resize the crop rectangle so it matches a target ratio, keeping its centre. */
  const applyAspect = useCallback(
    (ratio: number | null, source: CropRect): CropRect => {
      if (ratio === null) return source
      const centreX = source.x + source.w / 2
      const centreY = source.y + source.h / 2
      let width = source.w
      let height = source.w / ratio
      if (height > source.h) {
        height = source.h
        width = height * ratio
      }
      const x = Math.min(1 - width, Math.max(0, centreX - width / 2))
      const y = Math.min(1 - height, Math.max(0, centreY - height / 2))
      return { x, y, w: width, h: height }
    },
    [],
  )

  const chooseAspect = useCallback(
    (id: string) => {
      setAspectId(id)
      const target = ASPECTS.find((item) => item.id === id) ?? ASPECTS[0]
      setCrop((current) => applyAspect(target.ratio, current))
    },
    [applyAspect],
  )

  /** The biggest rectangle with the target ratio that fits in the source. */
  const fitToFrame = useCallback((): CropRect => {
    const ratio = aspect.ratio
    if (ratio === null || videoSize.width === 0 || videoSize.height === 0) {
      return { x: 0, y: 0, w: 1, h: 1 }
    }
    const sourceRatio = videoSize.width / videoSize.height
    let width = 1
    let height = 1
    if (ratio > sourceRatio) {
      height = 1
      width = sourceRatio / ratio
    } else {
      width = 1
      height = ratio / sourceRatio
    }
    return { x: (1 - width) / 2, y: (1 - height) / 2, w: width, h: height }
  }, [aspect.ratio, videoSize.height, videoSize.width])

  /** Move or resize the crop rectangle from a pointer drag. */
  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, mode: 'move' | 'resize') => {
      event.preventDefault()
      event.stopPropagation()
      const frame = frameRef.current
      if (!frame) return
      const bounds = frame.getBoundingClientRect()
      const startX = event.clientX
      const startY = event.clientY
      const origin = crop
      const target = event.currentTarget
      target.setPointerCapture(event.pointerId)

      const onMove = (moveEvent: PointerEvent) => {
        const dx = (moveEvent.clientX - startX) / bounds.width
        const dy = (moveEvent.clientY - startY) / bounds.height
        if (mode === 'move') {
          const x = Math.min(1 - origin.w, Math.max(0, origin.x + dx))
          const y = Math.min(1 - origin.h, Math.max(0, origin.y + dy))
          setCrop({ ...origin, x, y })
        } else {
          const width = Math.min(1 - origin.x, Math.max(0.02, origin.w + dx))
          const height = Math.min(1 - origin.y, Math.max(0.02, origin.h + dy))
          setCrop({ ...origin, w: width, h: height })
        }
      }
      const onUp = () => {
        target.releasePointerCapture?.(event.pointerId)
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [crop],
  )

  const exportCrop = useCallback(async (): Promise<void> => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    setBusy(true)
    try {
      await awaitNextFrame(video)
      const sourceWidth = video.videoWidth
      const sourceHeight = video.videoHeight
      if (sourceWidth === 0 || sourceHeight === 0) {
        setMessage('This video has no visible frames to crop.')
        return
      }
      const sx = Math.round(crop.x * sourceWidth)
      const sy = Math.round(crop.y * sourceHeight)
      const sw = Math.max(1, Math.round(crop.w * sourceWidth))
      const sh = Math.max(1, Math.round(crop.h * sourceHeight))
      canvas.width = sw
      canvas.height = sh
      const context = canvas.getContext('2d')
      if (!context) {
        setMessage('This browser refused to give the tool a 2D canvas context.')
        return
      }
      context.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh)
      const blob = format === 'png' ? await canvasToPng(canvas) : await canvasToJpeg(canvas, 0.92)
      const previous = result
      setResult({ url: URL.createObjectURL(blob), blob })
      if (previous) URL.revokeObjectURL(previous.url)
      setMessage(`Cropped ${sw}×${sh} pixels from the frame.`)
    } catch {
      setMessage('Could not read a frame from this video.')
    } finally {
      setBusy(false)
    }
  }, [crop, format, result])

  const downloadResult = useCallback(() => {
    if (!result || !file) return
    downloadBlob(result.blob, withExtension(file.name, format === 'png' ? 'png' : 'jpg'))
  }, [file, format, result])

  const cropWidth = Math.round(crop.w * videoSize.width)
  const cropHeight = Math.round(crop.h * videoSize.height)
  const actualRatio = cropHeight > 0 ? cropWidth / cropHeight : 0

  return (
    <ToolShell
      inputTitle="Video"
      outputTitle="Crop"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="crop-aspect">
                Target aspect ratio
              </label>
              <select
                id="crop-aspect"
                className="select w-48"
                value={aspectId}
                onChange={(e) => chooseAspect(e.target.value)}
              >
                {ASPECTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="crop-format">
                Image format
              </label>
              <select
                id="crop-format"
                className="select w-32"
                value={format}
                onChange={(e) => setFormat(e.target.value === 'jpeg' ? 'jpeg' : 'png')}
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
            </div>
          </div>
          <p className="text-sm text-ink-600">
            Drag the rectangle to move the crop, or drag its corner to resize. The export is
            taken from the video's own pixels, so it stays sharp.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              const next = files[0] ?? null
              setFile(next)
              setResult(null)
              setMessage(null)
              setVideoSize({ width: 0, height: 0 })
            }}
            accept="video/*,.mp4,.webm,.mov,.mkv,.avi"
            label="Drop a video file here"
            hint="MP4, WebM, MOV and AVI are decoded by the browser"
          />
          {url && (
            <div ref={frameRef} className="relative w-full">
              <video
                ref={videoRef}
                src={url}
                controls
                playsInline
                muted
                preload="auto"
                aria-label={`Video to crop${file ? `: ${file.name}` : ''}`}
                className="block w-full border-2 border-ink bg-black"
                onLoadedMetadata={(e) => {
                  const { videoWidth, videoHeight } = e.currentTarget
                  setVideoSize({ width: videoWidth, height: videoHeight })
                  const ratio =
                    aspect.ratio ?? (videoHeight > 0 ? videoWidth / videoHeight : null)
                  setCrop(
                    ratio === null
                      ? { x: 0, y: 0, w: 1, h: 1 }
                      : (() => {
                          const sourceRatio = videoWidth / videoHeight
                          const width = ratio > sourceRatio ? sourceRatio / ratio : 1
                          const height = ratio > sourceRatio ? 1 : ratio / sourceRatio
                          return {
                            x: (1 - width) / 2,
                            y: (1 - height) / 2,
                            w: width,
                            h: height,
                          }
                        })(),
                  )
                }}
              >
                Your browser cannot play this video file.
              </video>

              <div
                className="pointer-events-none absolute border-4 border-yellow bg-yellow/20"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                }}
              >
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Move the crop rectangle"
                  aria-valuetext={`${cropWidth} by ${cropHeight} pixels`}
                  className="pointer-events-auto absolute inset-0 cursor-move"
                  onPointerDown={(e) => onPointerDown(e, 'move')}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      const delta = e.key === 'ArrowLeft' ? -0.02 : 0.02
                      setCrop((current) => ({
                        ...current,
                        x: Math.min(1 - current.w, Math.max(0, current.x + delta)),
                      }))
                    }
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      const delta = e.key === 'ArrowUp' ? -0.02 : 0.02
                      setCrop((current) => ({
                        ...current,
                        y: Math.min(1 - current.h, Math.max(0, current.y + delta)),
                      }))
                    }
                  }}
                />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Resize the crop rectangle"
                  aria-valuemin={0}
                  aria-valuemax={1}
                  aria-valuenow={Number(crop.w.toFixed(2))}
                  aria-valuetext={`${cropWidth} by ${cropHeight} pixels`}
                  className="pointer-events-auto absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize border-2 border-ink bg-yellow"
                  onPointerDown={(e) => onPointerDown(e, 'resize')}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                      const delta = e.key === 'ArrowLeft' ? -0.02 : 0.02
                      setCrop((current) => ({ ...current, w: Math.max(0.05, current.w + delta) }))
                    }
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      const delta = e.key === 'ArrowUp' ? -0.02 : 0.02
                      setCrop((current) => ({ ...current, h: Math.max(0.05, current.h + delta) }))
                    }
                  }}
                />
              </div>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void exportCrop()} disabled={!url || busy}>
              {busy ? 'Cropping…' : 'Crop the current frame'}
            </Button>
            <Button variant="ghost" onClick={() => setCrop(fitToFrame())} disabled={!url}>
              Fit to frame
            </Button>
            {file && (
              <Button
                variant="ghost"
                onClick={() => {
                  setFile(null)
                  setResult(null)
                  setMessage(null)
                }}
              >
                Reset
              </Button>
            )}
          </div>
          {message && (
            <p className="text-sm text-ink-600" aria-live="polite">
              {message}
            </p>
          )}
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {result ? (
            <>
              <img
                src={result.url}
                alt={`Cropped frame from ${file?.name ?? 'the video'} at ${aspect.label}`}
                className="max-h-[420px] w-full border-2 border-ink bg-black"
              />
              <div>
                <Button variant="dark" onClick={downloadResult}>
                  Download crop
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-400">
              Choose a target ratio, drag the crop rectangle, then crop the current frame.
            </p>
          )}
          <StatRow>
            <StatBox
              label="Source"
              value={`${videoSize.width}×${videoSize.height}`}
              tone="yellow"
            />
            <StatBox
              label="Crop size"
              value={`${cropWidth}×${cropHeight}`}
              tone="blue"
              hint="in source pixels"
            />
            <StatBox
              label="Crop ratio"
              value={actualRatio > 0 ? actualRatio.toFixed(3) : '—'}
              tone="coral"
              hint={`target ${aspect.label.toLowerCase()}`}
            />
            <StatBox
              label="Export size"
              value={result ? formatBytes(result.blob.size) : '—'}
              tone="mint"
            />
          </StatRow>
          <p className="text-sm text-ink-600">
            {aspect.ratio === null
              ? 'Keeping the source shape: the crop matches the video exactly until you drag it.'
              : `A ${aspect.label.toLowerCase()} crop from a ${videoSize.width}×${videoSize.height} frame gives ${cropWidth}×${cropHeight} pixels.`}
          </p>
        </div>
      }
    />
  )
}
