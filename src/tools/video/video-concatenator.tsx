import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { describeMime, formatDuration, formatMeasured, measureVideoDuration, pickWebmMime } from './shared'

interface Clip {
  file: File
  url: string
  duration: number
  width: number
  height: number
}

/**
 * Video Concatenator — joins several clips into one file.
 *
 * The clips are played back to back through a single canvas recorder, so the
 * join has to happen in real time and every clip is re-encoded. The output
 * size follows the first clip.
 */
export default function VideoConcatenatorTool(_props: ToolComponentProps) {
  const [clips, setClips] = useState<Clip[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cancelledRef = useRef(false)

  const mime = pickWebmMime('vp9')

  // Object URLs are owned by the clip list. A ref keeps the cleanup honest:
  // revoking on every list change would invalidate URLs of clips still in use.
  const clipsRef = useRef<Clip[]>([])
  clipsRef.current = clips

  useEffect(() => {
    return () => {
      for (const clip of clipsRef.current) URL.revokeObjectURL(clip.url)
    }
  }, [])

  const addFiles = async (files: File[]) => {
    setError(null)
    const added: Clip[] = []
    for (const file of files) {
      const url = URL.createObjectURL(file)
      const video = document.createElement('video')
      video.preload = 'metadata'
      video.muted = true
      video.src = url
      const meta = await new Promise<{ duration: number; width: number; height: number }>(
        (resolve) => {
          const done = () =>
            resolve({
              duration: Number.isFinite(video.duration) ? video.duration : 0,
              width: video.videoWidth,
              height: video.videoHeight,
            })
          video.addEventListener('loadedmetadata', done, { once: true })
          video.addEventListener('error', done, { once: true })
          window.setTimeout(done, 8000)
        },
      )
      video.removeAttribute('src')
      video.load()
      if (meta.width === 0) {
        URL.revokeObjectURL(url)
        setError(
          `"${file.name}" could not be decoded by this browser, so it cannot be joined. It may use a codec the browser does not support.`,
        )
        continue
      }
      added.push({ file, url, ...meta })
    }
    if (added.length > 0) setClips((previous) => [...previous, ...added])
  }

  const removeClip = (index: number) => {
    setClips((previous) => {
      const target = previous[index]
      if (target) URL.revokeObjectURL(target.url)
      return previous.filter((_, i) => i !== index)
    })
  }

  const moveClip = (index: number, direction: -1 | 1) => {
    setClips((previous) => {
      const next = [...previous]
      const target = index + direction
      if (target < 0 || target >= next.length) return previous
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const concatenate = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the join cannot run here.')
      return
    }
    if (clips.length < 2) {
      setError('Add at least two clips to join.')
      return
    }

    setBusy(true)
    setError(null)
    setProgress(0)
    setResult(null)
    cancelledRef.current = false

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setBusy(false)
      setError('Could not create a 2D canvas context.')
      return
    }

    // The output frame matches the first clip; later clips are fitted inside it.
    const width = clips[0].width
    const height = clips[0].height
    canvas.width = width
    canvas.height = height

    const stream = canvas.captureStream(30)
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: Math.round(bitrateMbps * 1_000_000),
    })
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data)
    }

    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve()
      recorder.onerror = () => resolve()
    })

    const total = clips.reduce((sum, clip) => sum + clip.duration, 0)

    try {
      recorder.start(250)
      let elapsedSource = 0

      for (const clip of clips) {
        if (cancelledRef.current) break
        setStatus(`Playing "${clip.file.name}" (${formatDuration(clip.duration)})…`)

        const video = document.createElement('video')
        video.src = clip.url
        video.muted = true
        video.playsInline = true
        video.currentTime = 0

        await new Promise<void>((resolve) => {
          video.addEventListener('loadeddata', () => resolve(), { once: true })
          video.addEventListener('error', () => resolve(), { once: true })
          window.setTimeout(resolve, 8000)
        })

        try {
          await video.play()
        } catch {
          setError(
            'The browser blocked playback of one of the clips. Click the preview once to allow playback, then try again.',
          )
          break
        }

        await new Promise<void>((resolve) => {
          const tick = () => {
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, width, height)
            const vw = video.videoWidth
            const vh = video.videoHeight
            if (vw > 0 && vh > 0) {
              const scale = Math.min(width / vw, height / vh)
              const dw = vw * scale
              const dh = vh * scale
              ctx.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh)
            }
            elapsedSource += 1 / 30
            setProgress(total > 0 ? Math.min(1, elapsedSource / total) : 0)
            if (video.ended || cancelledRef.current) {
              resolve()
              return
            }
            requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })

        video.pause()
        video.removeAttribute('src')
        video.load()
      }

      try {
        recorder.stop()
      } catch {
        // Already stopped.
      }
      await finished
      for (const track of stream.getTracks()) track.stop()

      if (chunks.length === 0) {
        setError('The recorder produced no data, so nothing was joined.')
        setStatus('')
        return
      }

      const blob = new Blob(chunks, { type: mime })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
      setStatus(`Joined ${clips.length} clips.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join those clips.')
      setStatus('')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, clips, mime])

  const reset = () => {
    cancelledRef.current = true
    setClips([])
    setResult(null)
    setError(null)
    setStatus('')
    setProgress(0)
  }

  const totalDuration = clips.reduce((sum, clip) => sum + clip.duration, 0)

  return (
    <ToolShell
      inputTitle="Clips"
      outputTitle="Joined video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="cat-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="cat-bitrate"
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
          <p className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
            <span className="font-display font-bold">This takes real time. </span>
            Joining clips means playing every one of them through the recorder in sequence, so a
            three-minute set of clips takes about three minutes to produce. The browser can also
            only record WebM here, so the joined file is WebM (VP9 or VP8).
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void addFiles(files)}
            accept="video/*"
            multiple
            label="Drop video clips here"
            hint="They are joined in the order you add them"
          />
          <canvas ref={canvasRef} className="hidden" />
          {clips.length > 0 && (
            <ol className="flex flex-col gap-2">
              {clips.map((clip, index) => (
                <li
                  key={clip.url}
                  className="flex flex-wrap items-center gap-2 border-2 border-ink bg-white px-3 py-2"
                >
                  <span className="font-display font-bold">{index + 1}.</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{clip.file.name}</span>
                  <span className="font-mono text-xs text-ink-600">
                    {clip.width}×{clip.height} · {formatDuration(clip.duration)}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveClip(index, -1)}
                    disabled={busy || index === 0}
                    aria-label={`Move ${clip.file.name} earlier`}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveClip(index, 1)}
                    disabled={busy || index === clips.length - 1}
                    aria-label={`Move ${clip.file.name} later`}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => removeClip(index)}
                    disabled={busy}
                    aria-label={`Remove ${clip.file.name}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void concatenate()}
              disabled={busy || clips.length < 2 || !mime}
            >
              {busy ? 'Joining…' : 'Join clips'}
            </Button>
            {clips.length > 0 && (
              <Button variant="ghost" onClick={reset} disabled={busy}>
                Reset
              </Button>
            )}
          </div>
          {busy && (
            <div className="flex flex-col gap-2">
              <div
                className="h-3 w-full border-2 border-ink bg-white"
                role="progressbar"
                aria-valuenow={Math.round(progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Join progress"
              >
                <div
                  className="h-full bg-accent-mint"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              {status && <p className="text-sm text-ink-600">{status}</p>}
              <Button variant="danger" size="sm" onClick={() => (cancelledRef.current = true)}>
                Cancel
              </Button>
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Clips" value={clips.length} tone="yellow" />
            <StatBox label="Total length" value={formatDuration(totalDuration)} tone="blue" />
            <StatBox label="Output frame" value={clips[0] ? `${clips[0].width}×${clips[0].height}` : '—'} tone="coral" />
            <StatBox label="Format" value={mime ? describeMime(mime) : 'Unavailable'} tone="mint" />
          </StatRow>
          {result ? (
            <>
              <StatRow>
                <StatBox label="Output length" value={formatMeasured(result.duration)} tone="yellow" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="blue" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() => result && downloadBlob(result.blob, 'joined-video.webm')}
              >
                Download .webm
              </Button>
              <p className="text-sm text-ink-600">
                The joined clip runs {formatMeasured(result.duration)} against a combined source of{' '}
                {formatDuration(totalDuration)}
                {result.duration > 0 && Math.abs(result.duration - totalDuration) > 1
                  ? ' — the browser’s recorder did not land exactly on the source timings.'
                  : result.duration <= 0
                    ? ' — the browser would not report the length of the file it produced.'
                    : '.'}{' '}
                Every clip was re-encoded, and the audio of each clip is dropped: the browser’s
                MediaRecorder cannot switch between separate audio tracks mid-recording, so the
                joined file is silent.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {clips.length >= 2
                  ? 'Press Join clips to play every clip through the recorder in order.'
                  : 'Add two or more clips to join them.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}
