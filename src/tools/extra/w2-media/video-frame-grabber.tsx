import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  awaitNextFrame,
  canvasToJpeg,
  canvasToPng,
  estimateFps,
  guessFrameRate,
  seekVideo,
  useObjectUrl,
} from './video-runtime'
import { formatPrecise } from './lib'

/** The image format the captured frame is written in. */
type CaptureFormat = 'png' | 'jpeg'

/**
 * Video Frame Grabber — captures single frames out of a video.
 *
 * The browser decodes the video into a `<video>` element; the frame under the
 * playhead is drawn onto a canvas and exported as a PNG or JPEG. The frame
 * rate is measured from the presented frames where the browser exposes
 * `requestVideoFrameCallback`, so the step buttons move by a real frame.
 */
export default function VideoFrameGrabberTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const url = useObjectUrl(file)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [fps, setFps] = useState<number | null>(null)
  const [format, setFormat] = useState<CaptureFormat>('png')
  const [quality, setQuality] = useState(0.92)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [shot, setShot] = useState<{ url: string; blob: Blob; time: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 })

  // Release the preview URL when a new capture replaces it.
  useEffect(() => {
    return () => {
      if (shot) URL.revokeObjectURL(shot.url)
    }
  }, [shot])

  const effectiveFps = guessFrameRate(fps)

  const grab = useCallback(
    async (time: number): Promise<void> => {
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return
      setBusy(true)
      try {
        await seekVideo(video, time)
        await awaitNextFrame(video)
        const width = video.videoWidth
        const height = video.videoHeight
        if (width === 0 || height === 0) {
          setMessage('The video has no visible frames — the browser could not decode it.')
          return
        }
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) {
          setMessage('This browser refused to give the tool a 2D canvas context.')
          return
        }
        context.drawImage(video, 0, 0, width, height)
        const blob =
          format === 'png'
            ? await canvasToPng(canvas)
            : await canvasToJpeg(canvas, quality)
        const previous = shot
        const next = { url: URL.createObjectURL(blob), blob, time: video.currentTime }
        setShot(next)
        if (previous) URL.revokeObjectURL(previous.url)
        setCurrentTime(video.currentTime)
      } catch {
        setMessage('Could not read a frame from this video.')
      } finally {
        setBusy(false)
      }
    },
    [format, quality, shot],
  )

  const step = useCallback(
    async (direction: 1 | -1): Promise<void> => {
      const video = videoRef.current
      if (!video) return
      const frame = 1 / effectiveFps
      const target = Math.max(0, Math.min(video.duration || 0, video.currentTime + direction * frame))
      await grab(target)
    },
    [effectiveFps, grab],
  )

  const measure = useCallback(async (): Promise<void> => {
    const video = videoRef.current
    if (!video) return
    const measured = await estimateFps(video)
    setFps(measured)
    setMessage(
      measured === null
        ? 'This browser does not expose per-frame callbacks, so the step buttons use a 30 fps assumption.'
        : `Measured about ${measured} frames per second from the presented frames.`,
    )
  }, [])

  const downloadShot = useCallback(() => {
    if (!shot || !file) return
    downloadBlob(shot.blob, withExtension(file.name, format === 'png' ? 'png' : 'jpg'))
  }, [file, format, shot])

  return (
    <ToolShell
      inputTitle="Video"
      outputTitle="Captured frame"
      inputAccent="yellow"
      outputAccent="coral"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="grab-format">
                Image format
              </label>
              <select
                id="grab-format"
                className="select w-32"
                value={format}
                onChange={(e) => setFormat(e.target.value === 'jpeg' ? 'jpeg' : 'png')}
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
            </div>
            {format === 'jpeg' && (
              <div>
                <label className="label" htmlFor="grab-quality">
                  JPEG quality: {Math.round(quality * 100)}%
                </label>
                <input
                  id="grab-quality"
                  className="w-40"
                  type="range"
                  min={0.4}
                  max={1}
                  step={0.02}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                />
              </div>
            )}
          </div>
          <p className="text-sm text-ink-600">
            PNG keeps every pixel and is lossless. JPEG is much smaller but loses a little
            detail, which matters most on gradients and text.
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              const next = files[0] ?? null
              setFile(next)
              setShot(null)
              setFps(null)
              setMessage(null)
              setCurrentTime(0)
              setDuration(0)
              setVideoSize({ width: 0, height: 0 })
            }}
            accept="video/*,.mp4,.webm,.mov,.mkv,.avi"
            label="Drop a video file here"
            hint="MP4, WebM, MOV and AVI are decoded by the browser"
          />
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              preload="auto"
              aria-label={`Video to grab frames from${file ? `: ${file.name}` : ''}`}
              className="max-h-[320px] w-full border-2 border-ink bg-black"
              onLoadedMetadata={(e) => {
                setDuration(e.currentTarget.duration)
                setCurrentTime(e.currentTarget.currentTime)
                setVideoSize({ width: e.currentTarget.videoWidth, height: e.currentTarget.videoHeight })
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            >
              Your browser cannot play this video file.
            </video>
          )}
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void grab(currentTime)} disabled={!url || busy}>
              {busy ? 'Grabbing…' : 'Grab this frame'}
            </Button>
            <Button variant="ghost" onClick={() => void step(-1)} disabled={!url || busy}>
              Previous frame
            </Button>
            <Button variant="ghost" onClick={() => void step(1)} disabled={!url || busy}>
              Next frame
            </Button>
            <Button variant="secondary" onClick={() => void measure()} disabled={!url}>
              Measure frame rate
            </Button>
            {file && (
              <Button
                variant="ghost"
                onClick={() => {
                  setFile(null)
                  setShot(null)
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
          {shot ? (
            <>
              <img
                src={shot.url}
                alt={`Frame captured from ${file?.name ?? 'the video'} at ${formatPrecise(shot.time)}`}
                className="max-h-[420px] w-full border-2 border-ink bg-black"
              />
              <StatRow>
                <StatBox
                  label="Captured at"
                  value={formatPrecise(shot.time)}
                  tone="yellow"
                />
                <StatBox
                  label="Frame size"
                  value={`${videoSize.width}×${videoSize.height}`}
                  tone="blue"
                />
                <StatBox
                  label="File size"
                  value={formatBytes(shot.blob.size)}
                  tone="coral"
                />
                <StatBox
                  label="Format"
                  value={format === 'png' ? 'PNG' : 'JPEG'}
                  tone="mint"
                />
              </StatRow>
              <div>
                <Button variant="dark" onClick={downloadShot}>
                  Download frame
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-400">
              Scrub the video to the frame you want, then grab it.
            </p>
          )}
          {url && (
            <StatRow>
              <StatBox
                label="Position"
                value={formatPrecise(currentTime)}
                tone="yellow"
                hint={`of ${formatPrecise(duration)}`}
              />
              <StatBox
                label="Frame rate"
                value={fps === null ? 'not measured' : `${fps} fps`}
                tone="blue"
                hint={fps === null ? `stepping assumes ${effectiveFps} fps` : 'measured'}
              />
              <StatBox
                label="Frame length"
                value={`${(1 / effectiveFps).toFixed(4)} s`}
                tone="coral"
              />
              <StatBox
                label="Resolution"
                value={`${videoSize.width}×${videoSize.height}`}
                tone="mint"
              />
            </StatRow>
          )}
        </div>
      }
    />
  )
}
