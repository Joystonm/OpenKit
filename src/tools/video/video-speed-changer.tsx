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

/**
 * Video Speed Changer — re-encodes a clip at a different playback rate.
 *
 * The source element is played at the chosen rate while the canvas records
 * it, so the output really is faster or slower. The measured output duration
 * is compared with the expected one and reported honestly, because some
 * browsers clamp or ignore the rate.
 */
export default function VideoSpeedChangerTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [rate, setRate] = useState(2)
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const [fps, setFps] = useState(30)
  const [duration, setDuration] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [notice, setNotice] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)

  const mime = pickWebmMime('vp9')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setResult(null)
      setNotice('')
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  const change = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the speed change cannot run here.')
      return
    }

    setBusy(true)
    setError(null)
    setProgress(0)
    setResult(null)
    setNotice('')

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
        playbackRate: rate,
        audioTrack: tap.track,
        drawMode: 'fit',
        onProgress: (fraction) => setProgress(fraction),
      })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the speed of that video.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, fps, mime, rate])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setNotice('')
    setProgress(0)
    setRate(2)
  }

  const expectedDuration = duration > 0 ? duration / rate : 0
  const actualDuration = result?.duration ?? 0
  /** The browser refused to report the output length, so it cannot be checked. */
  const unmeasured = result !== null && actualDuration <= 0
  const rateWorked =
    result !== null && !unmeasured && expectedDuration > 0 && Math.abs(actualDuration - expectedDuration) < 0.35

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle="Speed-changed video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="speed-rate">
                Speed ({rate.toFixed(2)}×)
              </label>
              <input
                id="speed-rate"
                className="w-48 accent-ink"
                type="range"
                min={0.25}
                max={4}
                step={0.05}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="speed-preset">
                Preset
              </label>
              <div className="flex flex-wrap gap-2">
                {[0.25, 0.5, 0.75, 1, 1.5, 2, 4].map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={rate === value ? 'primary' : 'secondary'}
                    onClick={() => setRate(value)}
                    aria-pressed={rate === value}
                  >
                    {value}×
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="speed-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="speed-bitrate"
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
              <label className="label" htmlFor="speed-fps">
                Frame rate
              </label>
              <select
                id="speed-fps"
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
          <p className="text-sm text-ink-600">
            Below 1× the clip plays in slow motion; above 1× it plays fast. The source is decoded
            and re-encoded at the new rate, so this is a real speed change rather than a playback
            trick. The output is WebM ({mime ? describeMime(mime) : 'unavailable in this browser'}).
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="Re-encoded at the chosen speed"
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
            <Button variant="primary" onClick={() => void change()} disabled={!file || busy || !mime}>
              {busy ? 'Processing…' : 'Change speed'}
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
              aria-label="Speed change progress"
            >
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          {notice && <p className="text-sm text-ink-600">{notice}</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {result ? (
            <>
              <StatRow>
                <StatBox label="Source length" value={formatDuration(duration)} tone="yellow" />
                <StatBox label="Expected length" value={formatDuration(expectedDuration)} tone="blue" />
                <StatBox label="Output length" value={formatMeasured(actualDuration)} tone="coral" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="mint" />
              </StatRow>
              {unmeasured ? (
                <p className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
                  <span className="font-display font-bold">The output length could not be verified. </span>
                  The recording finished, but this browser would not report how long the file it
                  produced is, so the tool cannot confirm that the {rate.toFixed(2)}× speed was
                  applied. The file is a genuine re-encode of the source — play it back to check
                  the timing yourself.
                </p>
              ) : rateWorked ? (
                <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
                  The output runs {formatDuration(actualDuration)}, which matches the {rate.toFixed(2)}×
                  speed you asked for (expected {formatDuration(expectedDuration)}). The speed change
                  worked.
                </p>
              ) : (
                <p className="border-2 border-ink bg-accent-coral/40 px-3 py-2 text-sm">
                  <span className="font-display font-bold">The speed change did not take effect. </span>
                  At {rate.toFixed(2)}× the output should be about{' '}
                  {formatDuration(expectedDuration)} long, but the recorded file is{' '}
                  {formatDuration(actualDuration)} — the same length as the source. This browser
                  ignored the playback rate on the recording, so the file plays at its original
                  speed. The file is still a valid re-encode of the source, but it is not faster or
                  slower. Try a different rate, or another browser, if you need the timing changed.
                </p>
              )}
              <Button
                variant="primary"
                onClick={() => result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))}
              >
                Download .webm
              </Button>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {file
                  ? 'Choose a speed and press Change speed. The clip plays through once at the new rate while it is recorded.'
                  : 'Choose a video to change the speed of.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}
