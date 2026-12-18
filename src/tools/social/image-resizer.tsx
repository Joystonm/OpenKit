import { useCallback, useMemo, useRef, useState } from 'react'
import JSZip from 'jszip'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { Download, Image as ImageIcon } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import {
  downloadBlob,
  formatBytes,
  loadImageFile,
  safeFilename,
  withExtension,
} from '@/utils/download'
import { OutputHeading, Tag } from './social-ui'

interface TargetSize {
  id: string
  label: string
  platform: string
  width: number
  height: number
}

const TARGETS: TargetSize[] = [
  { id: 'instagram-post', label: 'Instagram post', platform: 'Instagram', width: 1080, height: 1080 },
  { id: 'instagram-portrait', label: 'Instagram portrait', platform: 'Instagram', width: 1080, height: 1350 },
  { id: 'instagram-story', label: 'Instagram story', platform: 'Instagram', width: 1080, height: 1920 },
  { id: 'x-post', label: 'X post', platform: 'X', width: 1600, height: 900 },
  { id: 'x-header', label: 'X header', platform: 'X', width: 1500, height: 500 },
  { id: 'linkedin-banner', label: 'LinkedIn banner', platform: 'LinkedIn', width: 1584, height: 396 },
  { id: 'linkedin-post', label: 'LinkedIn post', platform: 'LinkedIn', width: 1200, height: 627 },
  { id: 'tiktok', label: 'TikTok video', platform: 'TikTok', width: 1080, height: 1920 },
  { id: 'youtube-thumbnail', label: 'YouTube thumbnail', platform: 'YouTube', width: 1280, height: 720 },
  { id: 'facebook-cover', label: 'Facebook cover', platform: 'Facebook', width: 1640, height: 856 },
  { id: 'pinterest-pin', label: 'Pinterest pin', platform: 'Pinterest', width: 1000, height: 1500 },
]

type FitMode = 'cover' | 'contain' | 'stretch'

const FIT_MODES: { id: FitMode; label: string; hint: string }[] = [
  { id: 'cover', label: 'Cover', hint: 'Fill the frame, cropping the overflow' },
  { id: 'contain', label: 'Contain', hint: 'Fit the whole image inside, padding the rest' },
  { id: 'stretch', label: 'Stretch', hint: 'Distort to exactly fill the frame' },
]

interface Preview {
  target: TargetSize
  dataUrl: string
}

/**
 * Draw the source image into a canvas at the requested size using the chosen
 * fit mode, and return the canvas as a PNG blob.
 */
function renderToCanvas(
  image: HTMLImageElement,
  width: number,
  height: number,
  fit: FitMode,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser blocked 2D canvas rendering.')

  if (fit === 'stretch') {
    ctx.drawImage(image, 0, 0, width, height)
    return canvas
  }

  if (fit === 'contain') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    const scale = Math.min(width / image.width, height / image.height)
    const drawWidth = image.width * scale
    const drawHeight = image.height * scale
    ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
    return canvas
  }

  // cover
  const scale = Math.max(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
  return canvas
}

/** Convert a canvas to a PNG blob. */
function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The browser could not encode this image.'))
    }, 'image/png')
  })
}

export default function SocialImageResizer({ tool }: ToolComponentProps) {
  const [file, setFile] = useState<File | null>(null)
  const [previews, setPreviews] = useState<Preview[]>([])
  const [fit, setFit] = useState<FitMode>('cover')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  const activeTargets = useMemo(
    () => (selected.length === 0 ? TARGETS : TARGETS.filter((t) => selected.includes(t.id))),
    [selected],
  )

  const handleFiles = useCallback(
    async (files: File[]) => {
      const incoming = files[0]
      if (!incoming) return
      setError(null)
      setStatus(null)

      if (!incoming.type.startsWith('image/')) {
        setFile(null)
        setPreviews([])
        setError(`“${incoming.name}” is not an image. Drop a PNG, JPEG, WebP or GIF file.`)
        return
      }

      try {
        const image = await loadImageFile(incoming)
        imageRef.current = image
        setFile(incoming)
        setPreviews([])
        setStatus(
          `Loaded ${incoming.name} — ${image.width}×${image.height}px, ${formatBytes(incoming.size)}.`,
        )
      } catch {
        setFile(null)
        setPreviews([])
        setError('That image could not be decoded. It may be corrupt or in an unsupported format.')
      }
    },
    [],
  )

  const generate = useCallback(async () => {
    const image = imageRef.current
    if (!image) {
      setError('Add an image first.')
      return
    }
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const next: Preview[] = []
      for (const target of TARGETS) {
        const canvas = renderToCanvas(image, target.width, target.height, fit)
        // A small preview keeps the DOM light; the ZIP uses the full canvas.
        const previewScale = Math.min(1, 320 / Math.max(target.width, target.height))
        const previewCanvas = document.createElement('canvas')
        previewCanvas.width = Math.max(1, Math.round(target.width * previewScale))
        previewCanvas.height = Math.max(1, Math.round(target.height * previewScale))
        const previewCtx = previewCanvas.getContext('2d')
        if (!previewCtx) throw new Error('Your browser blocked 2D canvas rendering.')
        previewCtx.drawImage(canvas, 0, 0, previewCanvas.width, previewCanvas.height)
        next.push({ target, dataUrl: previewCanvas.toDataURL('image/png') })
      }
      setPreviews(next)
      setStatus(`Rendered ${next.length} sizes in ${fit} mode.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The image could not be resized.')
    } finally {
      setBusy(false)
    }
  }, [fit])

  const downloadZip = useCallback(async () => {
    const image = imageRef.current
    if (!image) {
      setError('Add an image first.')
      return
    }
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const zip = new JSZip()
      const base = safeFilename(file?.name.replace(/\.[^.]+$/, '') ?? 'image')
      for (const target of activeTargets) {
        const canvas = renderToCanvas(image, target.width, target.height, fit)
        const blob = await canvasToBlob(canvas)
        zip.file(withExtension(`${base}-${target.id}-${target.width}x${target.height}`, 'png'), blob)
      }
      const archive = await zip.generateAsync({ type: 'blob' })
      downloadBlob(archive, withExtension(`${base}-social-sizes`, 'zip'))
      setStatus(`Downloaded a ZIP with ${activeTargets.length} sizes.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ZIP could not be created.')
    } finally {
      setBusy(false)
    }
  }, [activeTargets, file, fit])

  const toggleTarget = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    )
  }

  const reset = () => {
    setFile(null)
    setPreviews([])
    setSelected([])
    setError(null)
    setStatus(null)
    setFit('cover')
    imageRef.current = null
  }

  return (
    <ToolShell
      inputTitle="Your image"
      outputTitle="Resized versions"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <FileDrop
            onFiles={(files) => void handleFiles(files)}
            accept="image/*"
            label="Drop an image here"
            hint="PNG, JPEG, WebP or GIF — nothing is uploaded"
          />

          {file && (
            <div className="border-2 border-ink bg-card px-3 py-2 text-sm">
              <p className="font-display text-xs font-bold uppercase tracking-wide">Loaded file</p>
              <p className="mt-1 break-all font-mono text-[12px]">{file.name}</p>
              <p className="text-[11px] text-ink-600">
                {file.type || 'unknown type'} · {formatBytes(file.size)}
              </p>
            </div>
          )}

          <div>
            <span className="label" id="sir-fit-label">
              Fit mode
            </span>
            <div className="flex flex-col gap-1" role="group" aria-labelledby="sir-fit-label">
              {FIT_MODES.map((mode) => (
                <label
                  key={mode.id}
                  className={`flex cursor-pointer items-start gap-2 border-2 border-ink px-3 py-2 text-sm ${
                    fit === mode.id ? 'bg-accent-yellow' : 'bg-card'
                  }`}
                >
                  <input
                    type="radio"
                    name="sir-fit"
                    value={mode.id}
                    checked={fit === mode.id}
                    onChange={() => setFit(mode.id)}
                    className="mt-0.5 h-4 w-4 accent-[#171717]"
                  />
                  <span>
                    <span className="font-display font-bold">{mode.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-600">{mode.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void generate()} disabled={!file || busy}>
              {busy ? 'Working…' : 'Resize'}
            </Button>
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => void downloadZip()}
              disabled={!file || busy}
            >
              Download ZIP ({activeTargets.length})
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
          {status && !error && (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">{status}</p>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sizes" value={activeTargets.length} tone="yellow" />
            <StatBox label="Rendered" value={previews.length} tone="mint" />
            <StatBox label="Fit mode" value={FIT_MODES.find((m) => m.id === fit)?.label ?? ''} tone="blue" />
            <StatBox
              label="Source"
              value={file ? formatBytes(file.size) : '—'}
              tone="coral"
            />
          </StatRow>

          <OutputHeading>Which sizes to include</OutputHeading>
          <p className="hint">
            Tick a size to limit the ZIP. With nothing ticked, every size is included.
          </p>
          <div className="flex flex-wrap gap-1">
            {TARGETS.map((target) => {
              const isOn = selected.includes(target.id)
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => toggleTarget(target.id)}
                  aria-pressed={isOn}
                  className={`border-2 border-ink px-2 py-1 text-left text-[11px] font-medium ${
                    isOn ? 'bg-accent-mint' : 'bg-card hover:bg-accent-yellow/50'
                  }`}
                >
                  <span className="block font-display font-bold">{target.label}</span>
                  <span className="font-mono text-ink-600">
                    {target.width}×{target.height}
                  </span>
                </button>
              )
            })}
          </div>

          <OutputHeading>Previews</OutputHeading>
          {previews.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-ink-200 bg-card px-4 py-10 text-center">
              <ImageIcon className="h-6 w-6 text-ink-400" aria-hidden />
              <p className="text-sm text-ink-400">
                Add an image and press Resize to preview every platform size.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {previews.map((preview) => (
                <figure key={preview.target.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-center border-2 border-ink bg-card p-1">
                    <img
                      src={preview.dataUrl}
                      alt={`${preview.target.label} preview at ${preview.target.width} by ${preview.target.height}`}
                      className="max-h-32 w-auto max-w-full object-contain"
                    />
                  </div>
                  <figcaption className="font-display text-[10px] font-bold uppercase tracking-wide">
                    {preview.target.label}
                  </figcaption>
                  <span className="font-mono text-[11px] text-ink-600">
                    {preview.target.width}×{preview.target.height}
                  </span>
                  <Tag>{preview.target.platform}</Tag>
                </figure>
              ))}
            </div>
          )}

          <p className="hint">
            {tool.name} draws every size locally on a canvas and packs them into a ZIP — no
            upload, no server.
          </p>
        </>
      }
    />
  )
}
