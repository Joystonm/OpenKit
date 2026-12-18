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
  type DrawMode,
} from './shared'

/**
 * Video Resizer — scales a video to new dimensions and re-encodes it.
 *
 * Three aspect behaviours are offered: `fit` (letterbox inside the target),
 * `fill` (crop to cover the target) and `stretch` (ignore the aspect ratio).
 */
export default function VideoResizerTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [source, setSource] = useState({ width: 0, height: 0 })
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [lockAspect, setLockAspect] = useState(true)
  const [mode, setMode] = useState<DrawMode>('fit')
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const [fps, setFps] = useState(30)
  const [duration, setDuration] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)

  const mime = pickWebmMime('vp9')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      const w = video.videoWidth
      const h = video.videoHeight
      setSource({ width: w, height: h })
      setWidth(w)
      setHeight(h)
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setResult(null)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  /** Keep the target in step with the source aspect ratio while locked. */
  const onWidthChange = (next: number) => {
    setWidth(next)
    if (lockAspect && source.width && source.height) {
      setHeight(Math.max(2, Math.round((next * source.height) / source.width)))
    }
  }

  const onHeightChange = (next: number) => {
    setHeight(next)
    if (lockAspect && source.width && source.height) {
      setWidth(Math.max(2, Math.round((next * source.width) / source.height)))
    }
  }

  const presets = [
    { label: '50%', factor: 0.5 },
    { label: '75%', factor: 0.75 },
    { label: '100%', factor: 1 },
    { label: '200%', factor: 2 },
  ]

  const encode = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the resize cannot run here.')
      return
    }
    const targetWidth = Math.max(2, Math.round(width))
    const targetHeight = Math.max(2, Math.round(height))

    setBusy(true)
    setError(null)
    setProgress(0)
    setResult(null)

    try {
      const tap = await createAudioTap(video)
      const blob = await recordVideo({
        video,
        canvas,
        width: targetWidth,
        height: targetHeight,
        fps,
        bitrate: Math.round(bitrateMbps * 1_000_000),
        mimeType: mime,
        audioTrack: tap.track,
        drawMode: mode,
        onProgress: (fraction) => setProgress(fraction),
      })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resize that video.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, fps, height, mime, mode, width])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setProgress(0)
    setLockAspect(true)
    setMode('fit')
  }

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle="Resized video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="rz-width">
                Width (px)
              </label>
              <input
                id="rz-width"
                className="input w-28"
                type="number"
                min={2}
                max={7680}
                value={width}
                onChange={(e) => onWidthChange(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <label className="label" htmlFor="rz-height">
                Height (px)
              </label>
              <input
                id="rz-height"
                className="input w-28"
                type="number"
                min={2}
                max={4320}
                value={height}
                onChange={(e) => onHeightChange(Number(e.target.value) || 0)}
              />
            </div>
            <div className="flex items-center gap-2 pb-1">
              <input
                id="rz-lock"
                type="checkbox"
                checked={lockAspect}
                onChange={(e) => setLockAspect(e.target.checked)}
              />
              <label className="label mb-0" htmlFor="rz-lock">
                Lock aspect ratio
              </label>
            </div>
            <div>
              <label className="label" htmlFor="rz-mode">
                Aspect handling
              </label>
              <select
                id="rz-mode"
                className="select w-48"
                value={mode}
                onChange={(e) => setMode(e.target.value as DrawMode)}
              >
                <option value="fit">Fit — letterbox inside the frame</option>
                <option value="fill">Fill — crop to cover the frame</option>
                <option value="stretch">Stretch — ignore the aspect</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rz-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="rz-bitrate"
                className="w-40 accent-ink"
                type="range"
                min={0.2}
                max={20}
                step={0.2}
                value={bitrateMbps}
                onChange={(e) => setBitrateMbps(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="rz-fps">
                Frame rate
              </label>
              <select
                id="rz-fps"
                className="select w-28"
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
              >
                <option value={15}>15 fps</option>
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="label mb-0 self-center">Presets:</span>
            {presets.map((preset) => (
              <Button
                key={preset.label}
                size="sm"
                variant="secondary"
                onClick={() => {
                  const w = Math.max(2, Math.round(source.width * preset.factor))
                  setWidth(w)
                  setHeight(Math.max(2, Math.round(source.height * preset.factor)))
                }}
                disabled={!source.width}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="Scaled and re-encoded locally"
          />
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              className="max-h-[280px] w-full border-2 border-ink bg-black"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void encode()} disabled={!file || busy || !mime}>
              {busy ? 'Resizing…' : 'Resize video'}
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
              aria-label="Resize progress"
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
                <StatBox label="Source" value={`${source.width}×${source.height}`} tone="yellow" />
                <StatBox label="Output" value={`${width}×${height}`} tone="blue" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="coral" />
                <StatBox label="Format" value={describeMime(result.mime)} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Source length" value={formatDuration(duration)} />
                <StatBox label="Output length" value={formatMeasured(result.duration)} />
              </StatRow>
              <Button
                variant="primary"
                onClick={() => result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))}
              >
                Download .webm
              </Button>
              <p className="text-sm text-ink-600">
                The output is WebM ({describeMime(result.mime)}).{' '}
                {mode === 'fit'
                  ? 'The source is letterboxed inside the new frame, so black bars appear where the shapes do not match.'
                  : mode === 'fill'
                    ? 'The source is scaled up and cropped to fill the new frame, so the edges are cut off.'
                    : 'The source is stretched to the new dimensions, which distorts the picture.'}
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {file
                  ? 'Ready to resize. The clip plays through once while it is recorded.'
                  : 'Choose a video to resize.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}
