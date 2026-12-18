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

interface EncodeResult {
  blob: Blob
  duration: number
  width: number
  height: number
  mime: string
}

/**
 * Video Compressor and Video to WebM.
 *
 * Both re-encode by drawing the decoded frames onto a canvas and capturing
 * that canvas with `MediaRecorder`. The output container is always WebM
 * (VP8 or VP9) — the browser cannot mux MP4 here, and the UI says so.
 */
export default function VideoCompressorTool({ tool }: ToolComponentProps) {
  const isConverter = tool.id === 'video-to-webm'
  const [file, setFile] = useState<File | null>(null)
  const [bitrateMbps, setBitrateMbps] = useState(isConverter ? 4 : 2)
  const [fps, setFps] = useState(30)
  const [scale, setScale] = useState(100)
  const [keepAudio, setKeepAudio] = useState(true)
  const [prefer, setPrefer] = useState<'vp9' | 'vp8'>('vp9')
  const [duration, setDuration] = useState(0)
  const [sourceSize, setSourceSize] = useState({ width: 0, height: 0 })
  const [result, setResult] = useState<EncodeResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setSourceSize({ width: video.videoWidth, height: video.videoHeight })
      setResult(null)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  const mime = pickWebmMime(prefer)

  const encode = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the conversion is not possible here.')
      return
    }

    setBusy(true)
    setError(null)
    setProgress(0)
    setResult(null)

    try {
      const factor = Math.max(0.1, Math.min(2, scale / 100))
      const width = Math.max(2, Math.round((sourceSize.width || video.videoWidth) * factor))
      const height = Math.max(2, Math.round((sourceSize.height || video.videoHeight) * factor))

      let audioTrack: MediaStreamTrack | null = null
      let audioAvailable = false
      if (keepAudio) {
        const tap = await createAudioTap(video)
        audioTrack = tap.track
        audioAvailable = !tap.silent
      }

      setStatus(
        `Re-encoding in ${describeMime(mime)} at ${bitrateMbps} Mbps — this plays through in real time, so it takes about as long as the clip.`,
      )

      const blob = await recordVideo({
        video,
        canvas,
        width,
        height,
        fps,
        bitrate: Math.round(bitrateMbps * 1_000_000),
        mimeType: mime,
        audioTrack,
        drawMode: 'fit',
        onProgress: (fraction) => setProgress(fraction),
      })

      const outDuration = await measureVideoDuration(blob)
      setResult({
        blob,
        duration: outDuration,
        width,
        height,
        mime,
      })
      setStatus(
        audioAvailable
          ? 'Re-encoded with the original audio track.'
          : keepAudio
            ? 'Re-encoded, but this browser could not capture the original audio track, so the output is silent.'
            : 'Re-encoded without audio.',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not re-encode that video.')
      setStatus('')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, fps, keepAudio, mime, prefer, scale, sourceSize.height, sourceSize.width])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setStatus('')
    setProgress(0)
    setScale(100)
    setBitrateMbps(isConverter ? 4 : 2)
  }

  const savings =
    result && file ? (1 - result.blob.size / file.size) * 100 : null

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle={isConverter ? 'Converted file' : 'Compressed file'}
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="enc-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="enc-bitrate"
                className="w-44 accent-ink"
                type="range"
                min={0.2}
                max={20}
                step={0.2}
                value={bitrateMbps}
                onChange={(e) => setBitrateMbps(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="enc-fps">
                Frame rate ({fps} fps)
              </label>
              <select
                id="enc-fps"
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
            <div>
              <label className="label" htmlFor="enc-scale">
                Resolution ({scale}%)
              </label>
              <input
                id="enc-scale"
                className="w-44 accent-ink"
                type="range"
                min={10}
                max={200}
                step={5}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="enc-codec">
                Video codec
              </label>
              <select
                id="enc-codec"
                className="select w-32"
                value={prefer}
                onChange={(e) => setPrefer(e.target.value === 'vp8' ? 'vp8' : 'vp9')}
              >
                <option value="vp9">VP9</option>
                <option value="vp8">VP8</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pb-1">
              <input
                id="enc-audio"
                type="checkbox"
                checked={keepAudio}
                onChange={(e) => setKeepAudio(e.target.checked)}
              />
              <label className="label mb-0" htmlFor="enc-audio">
                Keep audio
              </label>
            </div>
          </div>
          <p className="text-sm text-ink-600">
            <span className="font-display font-bold">Output format: </span>
            {mime ? (
              <>
                {describeMime(mime)} (.webm). Browsers can only mux WebM here — this tool cannot
                write an MP4, and it never claims to.
              </>
            ) : (
              'This browser reports no WebM recording support, so the conversion cannot run here.'
            )}
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint={isConverter ? 'Converted to WebM locally' : 'Re-encoded to a smaller file locally'}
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
              {busy ? 'Encoding…' : isConverter ? 'Convert to WebM' : 'Compress'}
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
              aria-label="Encoding progress"
            >
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          {status && !error && <p className="text-sm text-ink-600">{status}</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {!result && !error && (
            <p className="text-sm text-ink-400">
              {file
                ? 'Ready to re-encode. The clip plays through once, in real time, while it is recorded.'
                : 'Choose a video to compress.'}
            </p>
          )}
          {result && (
            <>
              <StatRow>
                <StatBox label="Original" value={formatBytes(file?.size ?? 0)} tone="yellow" />
                <StatBox label="New size" value={formatBytes(result.blob.size)} tone="blue" />
                <StatBox
                  label="Change"
                  value={savings === null ? '—' : `${savings >= 0 ? '−' : '+'}${Math.abs(savings).toFixed(1)}%`}
                  tone="coral"
                  hint={savings === null ? undefined : savings >= 0 ? 'smaller' : 'larger'}
                />
                <StatBox label="Format" value={describeMime(result.mime)} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox label="Source length" value={formatDuration(duration)} />
                <StatBox label="Output length" value={formatMeasured(result.duration)} />
                <StatBox label="Output size" value={`${result.width}×${result.height}`} />
                <StatBox label="Bitrate" value={`${bitrateMbps} Mbps`} hint="target" />
              </StatRow>
              {savings !== null && savings < 0 && (
                <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
                  The re-encoded file is larger than the original ({formatBytes(result.blob.size)} vs{' '}
                  {formatBytes(file?.size ?? 0)}). That happens when the source was already heavily
                  compressed — re-encoding it at {bitrateMbps} Mbps adds data without adding quality.
                  Try a lower bitrate or a smaller resolution.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() =>
                    result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))
                  }
                >
                  Download .webm
                </Button>
              </div>
              <p className="text-sm text-ink-600">
                Output is WebM ({describeMime(result.mime)}). The file name is changed to{' '}
                <span className="font-mono">{file ? withExtension(file.name, 'webm') : 'video.webm'}</span>.
                {result.duration > 0 && Math.abs(result.duration - duration) > 0.5
                  ? ` Note: the output runs ${formatDuration(result.duration)} against a source of ${formatDuration(duration)} — the browser's recorder did not track the source timing exactly.`
                  : ''}
              </p>
            </>
          )}
        </>
      }
    />
  )
}
