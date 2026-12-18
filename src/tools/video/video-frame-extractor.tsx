import { useCallback, useEffect, useRef, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { awaitNextFrame, canvasToPng, formatPrecise, seekVideo, useObjectUrl } from './shared'

type Mode = 'single' | 'even'

/**
 * Video Frame Extractor — pulls still frames out of a video.
 *
 * Frames are grabbed by seeking the `<video>` element and drawing the decoded
 * frame onto a canvas, then exported as PNG files (optionally zipped) or as a
 * single contact sheet.
 */
export default function VideoFrameExtractorTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<Mode>('single')
  const [timestamp, setTimestamp] = useState(0)
  const [count, setCount] = useState(6)
  const [columns, setColumns] = useState(3)
  const [sheet, setSheet] = useState(false)
  const [duration, setDuration] = useState(0)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setTimestamp(0)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  /** The source times that will be grabbed. */
  const targets = useCallback((): number[] => {
    if (duration <= 0) return []
    if (mode === 'single') return [Math.min(timestamp, Math.max(0, duration - 0.05))]
    const total = Math.max(1, Math.floor(count))
    const list: number[] = []
    for (let i = 0; i < total; i += 1) {
      // Spread across the clip, avoiding the very last frame.
      list.push(Math.min(duration - 0.05, (duration * i) / total))
    }
    return list
  }, [mode, timestamp, count, duration])

  const extract = async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const times = targets()
    if (times.length === 0) {
      setError('The video has no readable duration yet.')
      return
    }

    setBusy(true)
    setError(null)
    setProgress(0)

    try {
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not create a 2D canvas context.')
      const width = video.videoWidth || 640
      const height = video.videoHeight || 360

      const frames: Blob[] = []
      for (let i = 0; i < times.length; i += 1) {
        await seekVideo(video, times[i])
        await awaitNextFrame(video)
        canvas.width = width
        canvas.height = height
        ctx.drawImage(video, 0, 0, width, height)
        frames.push(await canvasToPng(canvas))
        setProgress((i + 1) / times.length)
      }

      const base = file ? withExtension(file.name, '').replace(/\.$/, '') : 'frame'

      if (sheet) {
        const cols = Math.max(1, Math.floor(columns))
        const rows = Math.ceil(frames.length / cols)
        const sheetCanvas = document.createElement('canvas')
        sheetCanvas.width = width * cols
        sheetCanvas.height = height * rows
        const sheetCtx = sheetCanvas.getContext('2d')
        if (!sheetCtx) throw new Error('Could not create a 2D canvas context.')
        sheetCtx.fillStyle = '#000000'
        sheetCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height)
        for (let i = 0; i < frames.length; i += 1) {
          const bitmap = await createImageBitmap(frames[i])
          const x = (i % cols) * width
          const y = Math.floor(i / cols) * height
          sheetCtx.drawImage(bitmap, x, y, width, height)
          bitmap.close()
        }
        const blob = await canvasToPng(sheetCanvas)
        downloadBlob(blob, `${base}-sheet.png`)
      } else if (frames.length === 1) {
        downloadBlob(frames[0], `${base}-frame-${times[0].toFixed(2)}s.png`)
      } else {
        const zip = new JSZip()
        frames.forEach((frame, i) => {
          zip.file(`${base}-frame-${String(i + 1).padStart(2, '0')}-${times[i].toFixed(2)}s.png`, frame)
        })
        const blob = await zip.generateAsync({ type: 'blob' })
        downloadBlob(blob, `${base}-frames.zip`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not extract the frames.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }

  /** Grab one frame and show it in the output panel without downloading. */
  const previewFrame = async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    setError(null)
    try {
      await seekVideo(video, Math.min(timestamp, Math.max(0, duration - 0.05)))
      await awaitNextFrame(video)
      const width = video.videoWidth || 640
      const height = video.videoHeight || 360
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not create a 2D canvas context.')
      ctx.drawImage(video, 0, 0, width, height)
      const blob = await canvasToPng(canvas)
      if (preview) URL.revokeObjectURL(preview)
      setPreview(URL.createObjectURL(blob))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not grab that frame.')
    }
  }

  const reset = () => {
    setFile(null)
    setError(null)
    if (preview) URL.revokeObjectURL(preview)
    setPreview(null)
    setTimestamp(0)
    setCount(6)
    setProgress(0)
  }

  const times = targets()

  return (
    <ToolShell
      inputTitle="Video"
      outputTitle="Frames"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className="label" id="mode-label">
                Extraction mode
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="mode-label">
                <Button
                  size="sm"
                  variant={mode === 'single' ? 'primary' : 'default'}
                  onClick={() => setMode('single')}
                  aria-pressed={mode === 'single'}
                >
                  Single frame
                </Button>
                <Button
                  size="sm"
                  variant={mode === 'even' ? 'primary' : 'default'}
                  onClick={() => setMode('even')}
                  aria-pressed={mode === 'even'}
                >
                  Evenly spaced
                </Button>
              </div>
            </div>

            {mode === 'single' ? (
              <div>
                <label className="label" htmlFor="frame-timestamp">
                  Timestamp (seconds)
                </label>
                <input
                  id="frame-timestamp"
                  className="input w-32"
                  type="number"
                  min={0}
                  step={0.1}
                  max={Math.max(0, duration)}
                  value={timestamp}
                  onChange={(e) => setTimestamp(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="frame-count">
                  Number of frames
                </label>
                <input
                  id="frame-count"
                  className="input w-24"
                  type="number"
                  min={1}
                  max={60}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                />
              </div>
            )}

            <div>
              <label className="label" htmlFor="frame-sheet">
                Output
              </label>
              <select
                id="frame-sheet"
                className="select w-44"
                value={sheet ? 'sheet' : 'files'}
                onChange={(e) => setSheet(e.target.value === 'sheet')}
              >
                <option value="files">Separate PNG files</option>
                <option value="sheet">Single contact sheet</option>
              </select>
            </div>

            {sheet && (
              <div>
                <label className="label" htmlFor="frame-columns">
                  Sheet columns
                </label>
                <input
                  id="frame-columns"
                  className="input w-20"
                  type="number"
                  min={1}
                  max={10}
                  value={columns}
                  onChange={(e) => setColumns(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                />
              </div>
            )}
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="Frames are decoded and exported locally"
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
            <Button variant="primary" onClick={() => void extract()} disabled={!file || busy}>
              {busy ? 'Extracting…' : 'Extract frames'}
            </Button>
            <Button variant="secondary" onClick={() => void previewFrame()} disabled={!file || busy}>
              Preview frame
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
          {busy && (
            <div className="h-3 w-full border-2 border-ink bg-white" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-accent-mint" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {preview && (
            <div className="flex flex-col gap-2">
              <img
                src={preview}
                alt="Extracted video frame"
                className="max-w-full border-2 border-ink"
              />
            </div>
          )}
          <StatRow>
            <StatBox label="Frames" value={times.length} tone="yellow" />
            <StatBox label="Duration" value={formatPrecise(duration)} tone="blue" />
            <StatBox label="Output" value={sheet ? 'Contact sheet' : 'PNG files'} tone="coral" />
            <StatBox
              label="Times"
              value={times.length ? times.map((t) => `${t.toFixed(1)}s`).join(', ') : '—'}
              tone="mint"
            />
          </StatRow>
          <p className="text-sm text-ink-600">
            {mode === 'even'
              ? `The ${times.length} frames are spaced evenly across the clip, starting at 0.0s.`
              : 'A single frame is grabbed at the chosen timestamp.'}{' '}
            {sheet
              ? 'The contact sheet lays every frame out in a grid and downloads as one PNG.'
              : times.length > 1
                ? 'Multiple frames are downloaded together as a ZIP of PNG files.'
                : 'The frame downloads as a PNG.'}
          </p>
        </>
      }
    />
  )
}
