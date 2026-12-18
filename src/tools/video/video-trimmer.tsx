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
  formatMeasuredPrecise,
  formatPrecise,
  measureVideoDuration,
  pickWebmMime,
  recordVideo,
  seekVideo,
  useObjectUrl,
} from './shared'

type Handle = 'in' | 'out'

/**
 * Video Trimmer — cuts a clip between an in-point and an out-point.
 *
 * The two handles on the timeline can be dragged, and the numbers above them
 * stay in sync, so the cut points are always visible.
 */
export default function VideoTrimmerTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState(0)
  const [inPoint, setInPoint] = useState(0)
  const [outPoint, setOutPoint] = useState(0)
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const [fps, setFps] = useState(30)
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState<Handle | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const url = useObjectUrl(file)

  const mime = pickWebmMime('vp9')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      const d = Number.isFinite(video.duration) ? video.duration : 0
      setDuration(d)
      setInPoint(0)
      setOutPoint(d)
      setResult(null)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  /** Move a handle to a time taken from a pointer position on the timeline. */
  const timeFromPointer = useCallback(
    (clientX: number): number => {
      const track = trackRef.current
      if (!track || duration <= 0) return 0
      const rect = track.getBoundingClientRect()
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      return ratio * duration
    },
    [duration],
  )

  const onPointerDown = (handle: Handle) => (event: React.PointerEvent) => {
    event.preventDefault()
    setDragging(handle)
  }

  const onPointerMove = (event: React.PointerEvent) => {
    if (!dragging) return
    const time = timeFromPointer(event.clientX)
    if (dragging === 'in') {
      setInPoint(Math.min(time, Math.max(0, outPoint - 0.1)))
    } else {
      setOutPoint(Math.max(time, Math.min(duration, inPoint + 0.1)))
    }
  }

  const onPointerUp = () => setDragging(null)

  /** Jump the preview to a cut point so the user can hear/see what they picked. */
  const preview = async (time: number) => {
    const video = videoRef.current
    if (!video) return
    await seekVideo(video, time)
  }

  const trim = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the trim cannot run here.')
      return
    }
    if (outPoint - inPoint < 0.1) {
      setError('The out-point must be at least 0.1s after the in-point.')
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
        fps,
        bitrate: Math.round(bitrateMbps * 1_000_000),
        mimeType: mime,
        startTime: inPoint,
        endTime: outPoint,
        audioTrack: tap.track,
        drawMode: 'fit',
        onProgress: (fraction) => setProgress(fraction),
      })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not trim that video.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, fps, inPoint, mime, outPoint])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setProgress(0)
    setInPoint(0)
    setOutPoint(0)
  }

  const clipLength = Math.max(0, outPoint - inPoint)
  const inPercent = duration > 0 ? (inPoint / duration) * 100 : 0
  const outPercent = duration > 0 ? (outPoint / duration) * 100 : 100

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle="Trimmed video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="trim-in">
                In point (seconds)
              </label>
              <input
                id="trim-in"
                className="input w-32"
                type="number"
                min={0}
                max={duration}
                step={0.1}
                value={Number(inPoint.toFixed(2))}
                onChange={(e) => {
                  const next = Math.max(0, Number(e.target.value) || 0)
                  setInPoint(Math.min(next, Math.max(0, outPoint - 0.1)))
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="trim-out">
                Out point (seconds)
              </label>
              <input
                id="trim-out"
                className="input w-32"
                type="number"
                min={0}
                max={duration}
                step={0.1}
                value={Number(outPoint.toFixed(2))}
                onChange={(e) => {
                  const next = Number(e.target.value) || 0
                  setOutPoint(Math.max(next, Math.min(duration, inPoint + 0.1)))
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="trim-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="trim-bitrate"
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
              <label className="label" htmlFor="trim-fps">
                Frame rate
              </label>
              <select
                id="trim-fps"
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
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="Set the in and out points, then cut"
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

          {duration > 0 && (
            <div className="flex flex-col gap-2">
              <div
                ref={trackRef}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerUp}
                className="relative h-10 w-full cursor-pointer border-2 border-ink bg-white"
                role="group"
                aria-label="Trim timeline"
              >
                <div
                  className="absolute top-0 h-full bg-accent-yellow"
                  style={{ left: `${inPercent}%`, width: `${Math.max(0, outPercent - inPercent)}%` }}
                />
                <button
                  type="button"
                  onPointerDown={onPointerDown('in')}
                  aria-label={`In point at ${inPoint.toFixed(2)} seconds`}
                  className="absolute top-0 h-full w-3 -translate-x-1/2 cursor-ew-resize border-2 border-ink bg-accent-blue"
                  style={{ left: `${inPercent}%` }}
                />
                <button
                  type="button"
                  onPointerDown={onPointerDown('out')}
                  aria-label={`Out point at ${outPoint.toFixed(2)} seconds`}
                  className="absolute top-0 h-full w-3 -translate-x-1/2 cursor-ew-resize border-2 border-ink bg-accent-coral"
                  style={{ left: `${outPercent}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between text-xs font-mono text-ink-600">
                <span>0:00</span>
                <span>in {formatPrecise(inPoint)}</span>
                <span>out {formatPrecise(outPoint)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => void preview(inPoint)}>
                  Preview in point
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void preview(outPoint)}>
                  Preview out point
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setInPoint(0)
                    setOutPoint(duration)
                  }}
                >
                  Whole clip
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void trim()} disabled={!file || busy || !mime}>
              {busy ? 'Trimming…' : 'Trim video'}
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
              aria-label="Trim progress"
            >
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Source length" value={formatDuration(duration)} tone="yellow" />
            <StatBox label="Cut length" value={formatPrecise(clipLength)} tone="blue" />
            <StatBox label="In point" value={formatPrecise(inPoint)} tone="coral" />
            <StatBox label="Out point" value={formatPrecise(outPoint)} tone="mint" />
          </StatRow>
          {result ? (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatMeasured(result.duration)} tone="yellow" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox label="Format" value={describeMime(result.mime)} tone="mint" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() => result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))}
              >
                Download .webm
              </Button>
              <p className="text-sm text-ink-600">
                The cut runs from {formatPrecise(inPoint)} to {formatPrecise(outPoint)}, so it should be
                about {formatPrecise(clipLength)} long. The recorded file measured{' '}
                {formatMeasuredPrecise(result.duration)}. The output is WebM ({describeMime(result.mime)}) —
                cutting re-encodes the clip, so the picture is decoded and re-compressed rather than
                copied.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {file
                  ? 'Drag the blue and red handles to set the cut, then press Trim video. The clip plays through once while it is recorded.'
                  : 'Choose a video to trim.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}
