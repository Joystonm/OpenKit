import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { awaitNextFrame, formatDuration, seekVideo, useObjectUrl } from './shared'
import { encodeGif, type GifFrameInput } from '../images/lib/gif'
import { ResetButton } from '../images/lib/workspace'

/**
 * Video to GIF — cuts a clip out of a video and turns it into an animated GIF.
 *
 * The frames are grabbed by seeking the `<video>` element and drawing the
 * decoded picture onto a canvas, then written out with the GIF89a encoder in
 * `images/lib/gif.ts`. The whole thing happens in this tab.
 */

const FRAME_RATES = [5, 8, 10, 12, 15, 20]

export default function VideoToGifTool(_props: ToolComponentProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState(0)
  const [sourceSize, setSourceSize] = useState({ width: 0, height: 0 })
  const [fps, setFps] = useState(10)
  const [width, setWidth] = useState(480)
  const [startTime, setStartTime] = useState(0)
  const [endTime, setEndTime] = useState(3)
  const [loop, setLoop] = useState(0)
  const [colours, setColours] = useState(128)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const url = useObjectUrl(file)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      const length = Number.isFinite(video.duration) ? video.duration : 0
      setDuration(length)
      setSourceSize({ width: video.videoWidth, height: video.videoHeight })
      setStartTime(0)
      setEndTime(Math.min(3, Math.max(0.1, length)))
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  const targetHeight = useCallback(() => {
    const aspect = sourceSize.height / Math.max(1, sourceSize.width)
    return Math.max(1, Math.round(width * (Number.isFinite(aspect) ? aspect : 0.5625)))
  }, [sourceSize, width])

  const convert = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (duration <= 0) {
      setError('The video has no readable duration yet.')
      return
    }

    const from = Math.max(0, Math.min(startTime, duration - 0.05))
    const to = Math.max(from + 0.05, Math.min(endTime, duration))
    const span = to - from
    const rate = Math.max(1, fps)
    const frameCount = Math.max(1, Math.min(400, Math.round(span * rate)))

    setBusy(true)
    setError(null)
    setProgress(0)

    try {
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not create a 2D canvas context.')

      const outWidth = Math.max(16, Math.min(1600, Math.round(width)))
      const outHeight = Math.max(1, Math.round(outWidth * (sourceSize.height / Math.max(1, sourceSize.width))))
      canvas.width = outWidth
      canvas.height = outHeight

      const frames: GifFrameInput[] = []
      for (let index = 0; index < frameCount; index += 1) {
        const time = from + (span * index) / frameCount
        await seekVideo(video, time)
        await awaitNextFrame(video)
        ctx.drawImage(video, 0, 0, outWidth, outHeight)
        const data = ctx.getImageData(0, 0, outWidth, outHeight)
        frames.push({
          width: outWidth,
          height: outHeight,
          rgba: data.data,
          delayMs: Math.round(1000 / rate),
        })
        setProgress((index + 1) / frameCount)
      }

      const bytes = encodeGif(frames, loop, Math.max(2, Math.min(256, colours)))
      const result = new Blob([bytes], { type: 'image/gif' })
      setBlob(result)
    } catch (cause) {
      setBlob(null)
      setError(cause instanceof Error ? cause.message : 'The GIF could not be built.')
    } finally {
      setBusy(false)
    }
  }, [colours, duration, endTime, fps, loop, sourceSize, startTime, width])

  const reset = useCallback(() => {
    setFile(null)
    setBlob(null)
    setError(null)
    setProgress(0)
  }, [])

  const frames = Math.max(1, Math.round(Math.max(0, endTime - startTime) * fps))

  return (
    <ToolShell
      inputTitle="Video"
      outputTitle="Animated GIF"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label" htmlFor="gif-fps">
                Frames per second
              </label>
              <select
                id="gif-fps"
                className="select"
                value={fps}
                onChange={(event) => setFps(Number(event.target.value))}
              >
                {FRAME_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate} fps
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="gif-width">
                Width (pixels)
              </label>
              <input
                id="gif-width"
                type="number"
                className="input"
                min={64}
                max={1600}
                step={16}
                value={width}
                onChange={(event) => setWidth(Number(event.target.value) || 320)}
              />
            </div>
            <div>
              <label className="label" htmlFor="gif-start">
                Start (seconds)
              </label>
              <input
                id="gif-start"
                type="number"
                className="input"
                min={0}
                step={0.1}
                value={startTime}
                onChange={(event) => setStartTime(Number(event.target.value) || 0)}
              />
            </div>
            <div>
              <label className="label" htmlFor="gif-end">
                End (seconds)
              </label>
              <input
                id="gif-end"
                type="number"
                className="input"
                min={0}
                step={0.1}
                value={endTime}
                onChange={(event) => setEndTime(Number(event.target.value) || 0)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="gif-loop">
                Repeat count
              </label>
              <input
                id="gif-loop"
                type="number"
                className="input"
                min={0}
                max={100}
                value={loop}
                onChange={(event) => setLoop(Number(event.target.value) || 0)}
              />
              <p className="hint mt-1">0 means loop forever.</p>
            </div>
            <div>
              <label className="label" htmlFor="gif-colours">
                Colours per frame
              </label>
              <input
                id="gif-colours"
                type="number"
                className="input"
                min={8}
                max={256}
                step={8}
                value={colours}
                onChange={(event) => setColours(Number(event.target.value) || 128)}
              />
              <p className="hint mt-1">Fewer colours make a much smaller file.</p>
            </div>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              setFile(files[0] ?? null)
              setBlob(null)
              setError(null)
            }}
            accept="video/*"
            label="Drop a video here"
            hint="the clip is converted in this tab"
          />

          {url && (
            <video
              ref={videoRef}
              src={url}
              className="w-full border-2 border-ink bg-black"
              controls
              muted
              playsInline
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-600">
              {duration > 0
                ? `${formatDuration(duration)} long · ${sourceSize.width} × ${sourceSize.height}`
                : 'Reading the video…'}
            </span>
            <ResetButton onReset={reset} />
          </div>

          <Button variant="primary" onClick={() => void convert()} disabled={busy || duration <= 0}>
            {busy ? `Converting… ${Math.round(progress * 100)}%` : 'Convert to GIF'}
          </Button>

          {busy && (
            <div className="h-3 w-full border-2 border-ink bg-card">
              <div
                className="h-full bg-accent-mint"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Frames" value={frames} tone="yellow" />
            <StatBox label="Size" value={`${width} × ${targetHeight()}`} tone="blue" />
            <StatBox label="Length" value={`${Math.max(0, endTime - startTime).toFixed(1)}s`} tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {blob ? (
            <figure className="flex flex-col gap-2">
              <div className="flex justify-center overflow-hidden border-2 border-ink bg-card p-2">
                <img
                  src={URL.createObjectURL(blob)}
                  alt="Animated GIF preview"
                  className="max-h-[420px] max-w-full"
                />
              </div>
              <figcaption className="text-xs text-ink-600">GIF preview</figcaption>
            </figure>
          ) : (
            <p className="text-sm text-ink-400">
              Choose a clip and press convert to build the GIF.
            </p>
          )}

          <Button
            variant="primary"
            disabled={!blob}
            onClick={() => {
              if (blob) {
                const url2 = URL.createObjectURL(blob)
                const anchor = document.createElement('a')
                anchor.href = url2
                anchor.download = withExtension(file?.name ?? 'video', 'gif')
                document.body.appendChild(anchor)
                anchor.click()
                document.body.removeChild(anchor)
                setTimeout(() => URL.revokeObjectURL(url2), 10_000)
              }
            }}
          >
            Download the GIF
          </Button>

          <p className="hint">
            Each frame is grabbed by seeking the video and copying the decoded picture, so a longer
            clip takes a while. Short clips of two or three seconds work best.
          </p>
        </>
      }
    />
  )
}
