import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, withExtension } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { awaitNextFrame, canvasToJpeg, canvasToPng, formatPrecise, seekVideo, useObjectUrl } from './shared'

type Format = 'png' | 'jpeg'

/**
 * Video Thumbnail — grabs a single frame and exports it as a still image.
 */
export default function VideoThumbnailTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [format, setFormat] = useState<Format>('png')
  const [quality, setQuality] = useState(0.92)
  const [scale, setScale] = useState(100)
  const [image, setImage] = useState<{ url: string; blob: Blob; width: number; height: number } | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      const d = Number.isFinite(video.duration) ? video.duration : 0
      setDuration(d)
      setTime(0)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url)
    }
  }, [image])

  const capture = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    setBusy(true)
    setError(null)
    try {
      await seekVideo(video, Math.min(time, Math.max(0, duration - 0.05)))
      await awaitNextFrame(video)

      const sourceWidth = video.videoWidth || 0
      const sourceHeight = video.videoHeight || 0
      if (!sourceWidth || !sourceHeight) {
        throw new Error('The video frame could not be read. The file may use an unsupported codec.')
      }

      const factor = Math.max(0.05, scale / 100)
      const width = Math.max(1, Math.round(sourceWidth * factor))
      const height = Math.max(1, Math.round(sourceHeight * factor))
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not create a 2D canvas context.')
      ctx.drawImage(video, 0, 0, width, height)

      const blob =
        format === 'png' ? await canvasToPng(canvas) : await canvasToJpeg(canvas, quality)

      setImage({ url: URL.createObjectURL(blob), blob, width, height })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not capture that frame.')
    } finally {
      setBusy(false)
    }
  }, [duration, format, quality, scale, time])

  const download = () => {
    if (!image || !file) return
    downloadBlob(image.blob, withExtension(file.name, format))
  }

  const reset = () => {
    setFile(null)
    setError(null)
    setTime(0)
    setScale(100)
    setFormat('png')
    // The effect above revokes the previous object URL when the image changes.
    setImage(null)
  }

  return (
    <ToolShell
      inputTitle="Video"
      outputTitle="Thumbnail"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="thumb-time">
                Timestamp (seconds)
              </label>
              <input
                id="thumb-time"
                className="input w-32"
                type="number"
                min={0}
                step={0.1}
                max={Math.max(0, duration)}
                value={time}
                onChange={(e) => setTime(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div>
              <label className="label" htmlFor="thumb-scale">
                Size ({scale}%)
              </label>
              <input
                id="thumb-scale"
                className="w-40 accent-ink"
                type="range"
                min={10}
                max={200}
                step={5}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="thumb-format">
                Format
              </label>
              <select
                id="thumb-format"
                className="select w-28"
                value={format}
                onChange={(e) => setFormat(e.target.value === 'jpeg' ? 'jpeg' : 'png')}
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
            </div>
            {format === 'jpeg' && (
              <div>
                <label className="label" htmlFor="thumb-quality">
                  JPEG quality ({Math.round(quality * 100)}%)
                </label>
                <input
                  id="thumb-quality"
                  className="w-40 accent-ink"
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
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setFile(files[0] ?? null)}
            accept="video/*"
            label="Drop a video file here"
            hint="Pick a timestamp and grab a still frame"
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
            <Button variant="primary" onClick={() => void capture()} disabled={!file || busy}>
              {busy ? 'Capturing…' : 'Capture frame'}
            </Button>
            <Button variant="secondary" onClick={download} disabled={!image}>
              Download {format.toUpperCase()}
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {image ? (
            <img
              src={image.url}
              alt="Video thumbnail preview"
              className="max-w-full border-2 border-ink"
            />
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                Capture a frame to preview it here, then download it as PNG or JPEG.
              </p>
            )
          )}
          {image && (
            <StatRow>
              <StatBox label="Dimensions" value={`${image.width}×${image.height}`} tone="yellow" />
              <StatBox label="Format" value={format.toUpperCase()} tone="blue" />
              <StatBox label="Size" value={formatBytes(image.blob.size)} tone="coral" />
              <StatBox label="Video length" value={formatPrecise(duration)} tone="mint" />
            </StatRow>
          )}
        </>
      }
    />
  )
}
