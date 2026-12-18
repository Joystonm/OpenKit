import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import {
  buildFilterString,
  DEFAULT_ADJUSTMENTS,
  FILTER_PRESETS,
  type FilterAdjustments,
} from './lib/filters'

/**
 * Video Filters — colour adjustments applied to a clip.
 *
 * The adjustments are the ones a CSS filter offers, so the browser's own
 * compositor does the work. The preview shows the filtered picture, and the
 * export records the same filter into every frame of a new WebM file.
 */

/** Whether this browser can filter a canvas. */
function supportsCanvasFilter(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return false
    ctx.filter = 'brightness(1.1)'
    return ctx.filter === 'brightness(1.1)'
  } catch {
    return false
  }
}

interface SliderProps {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix?: string
  onChange: (value: number) => void
}

function Slider({ id, label, value, min, max, step, suffix = '', onChange }: SliderProps) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label} ({value.toFixed(step < 1 ? 2 : 0)}
        {suffix})
      </label>
      <input
        id={id}
        className="w-40 accent-ink"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

export default function VideoFiltersTool(_props: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [adjustments, setAdjustments] = useState<FilterAdjustments>({
    ...DEFAULT_ADJUSTMENTS,
  })
  const [preset, setPreset] = useState('original')
  const [bitrateMbps, setBitrateMbps] = useState(4)
  const [result, setResult] = useState<{ blob: Blob; duration: number; mime: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = useObjectUrl(file)
  const mime = pickWebmMime('vp9')
  const canFilter = useMemo(() => supportsCanvasFilter(), [])

  const filter = useMemo(() => buildFilterString(adjustments), [adjustments])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !url) return
    const onMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setResult(null)
    }
    video.addEventListener('loadedmetadata', onMeta)
    return () => video.removeEventListener('loadedmetadata', onMeta)
  }, [url])

  const update = useCallback(
    (patch: Partial<FilterAdjustments>) => {
      setAdjustments((current) => ({ ...current, ...patch }))
      setPreset('custom')
    },
    [],
  )

  const applyPreset = useCallback((id: string) => {
    const found = FILTER_PRESETS.find((entry) => entry.id === id)
    if (!found) return
    setAdjustments({ ...found.adjustments })
    setPreset(id)
  }, [])

  const exportVideo = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (!mime) {
      setError('This browser cannot record WebM video, so the filters cannot be exported here.')
      return
    }
    if (!canFilter) {
      setError('This browser cannot filter a canvas, so the filters cannot be applied here.')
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
        fps: 30,
        bitrate: Math.round(bitrateMbps * 1_000_000),
        mimeType: mime,
        audioTrack: tap.track,
        drawMode: 'fit',
        filter,
        onProgress: (fraction) => setProgress(fraction),
      })
      const outDuration = await measureVideoDuration(blob)
      setResult({ blob, duration: outDuration, mime })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not export that video.')
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }, [bitrateMbps, canFilter, filter, mime])

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setProgress(0)
    setAdjustments({ ...DEFAULT_ADJUSTMENTS })
    setPreset('original')
  }

  return (
    <ToolShell
      inputTitle="Source video"
      outputTitle="Filtered video"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div>
            <span className="label" id="vf-preset-label">
              Preset
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="vf-preset-label">
              {FILTER_PRESETS.map((entry) => (
                <Button
                  key={entry.id}
                  size="sm"
                  variant={preset === entry.id ? 'primary' : 'default'}
                  onClick={() => applyPreset(entry.id)}
                  aria-pressed={preset === entry.id}
                >
                  {entry.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <Slider
              id="vf-brightness"
              label="Brightness"
              value={adjustments.brightness}
              min={0}
              max={2}
              step={0.05}
              onChange={(value) => update({ brightness: value })}
            />
            <Slider
              id="vf-contrast"
              label="Contrast"
              value={adjustments.contrast}
              min={0}
              max={2}
              step={0.05}
              onChange={(value) => update({ contrast: value })}
            />
            <Slider
              id="vf-saturation"
              label="Saturation"
              value={adjustments.saturation}
              min={0}
              max={3}
              step={0.05}
              onChange={(value) => update({ saturation: value })}
            />
            <Slider
              id="vf-hue"
              label="Hue"
              value={adjustments.hue}
              min={-180}
              max={180}
              step={1}
              suffix="°"
              onChange={(value) => update({ hue: value })}
            />
            <Slider
              id="vf-grayscale"
              label="Greyscale"
              value={adjustments.grayscale}
              min={0}
              max={1}
              step={0.05}
              onChange={(value) => update({ grayscale: value })}
            />
            <Slider
              id="vf-sepia"
              label="Sepia"
              value={adjustments.sepia}
              min={0}
              max={1}
              step={0.05}
              onChange={(value) => update({ sepia: value })}
            />
            <Slider
              id="vf-blur"
              label="Blur"
              value={adjustments.blur}
              min={0}
              max={20}
              step={0.5}
              suffix="px"
              onChange={(value) => update({ blur: value })}
            />
            <div>
              <label className="label" htmlFor="vf-bitrate">
                Bitrate ({bitrateMbps} Mbps)
              </label>
              <input
                id="vf-bitrate"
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

          <p className="font-mono text-[11px] text-ink-600">filter: {filter}</p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => {
              setFile(files[0] ?? null)
              setResult(null)
              setError(null)
            }}
            accept="video/*"
            label="Drop a video file here"
            hint="The filters are burned into the exported file"
          />
          {url && (
            <video
              ref={videoRef}
              src={url}
              controls
              playsInline
              muted
              className="max-h-[260px] w-full border-2 border-ink bg-black"
              style={{ filter }}
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => void exportVideo()}
              disabled={!file || busy || !mime || !canFilter}
            >
              {busy ? 'Exporting…' : 'Export filtered video'}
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
              aria-label="Export progress"
            >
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
          {!canFilter && (
            <p className="border-2 border-ink bg-accent-coral/30 px-3 py-2 text-sm">
              This browser cannot apply CSS filters to a canvas, so the filters cannot be burned
              into a file here. The preview above still shows what the adjustments would do.
            </p>
          )}
          {result ? (
            <>
              <StatRow>
                <StatBox label="Source length" value={formatDuration(duration)} tone="yellow" />
                <StatBox label="Output length" value={formatMeasured(result.duration)} tone="blue" />
                <StatBox label="File size" value={formatBytes(result.blob.size)} tone="coral" />
                <StatBox label="Format" value={describeMime(result.mime)} tone="mint" />
              </StatRow>
              <Button
                variant="primary"
                onClick={() =>
                  result && file && downloadBlob(result.blob, withExtension(file.name, 'webm'))
                }
              >
                Download .webm
              </Button>
              <p className="text-sm text-ink-600">
                The adjustments are applied to every frame before it is encoded, so they are part
                of the picture. The output is WebM ({describeMime(result.mime)}), because that is
                the only format the browser can record here.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">
                {file
                  ? 'Adjust the picture and press Export filtered video. The clip plays through once while it is recorded.'
                  : 'Choose a video to adjust.'}
              </p>
            )
          )}
        </>
      }
    />
  )
}
