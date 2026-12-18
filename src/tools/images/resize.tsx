import { useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { createCanvas, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  SelectField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

type ResizeMode = 'fit' | 'exact'

/** Resize an image to new pixel dimensions. */
export default function ImageResizer(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [mode, setMode] = useState<ResizeMode>('fit')
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(0)
  const [noUpscale, setNoUpscale] = useState(false)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  // Reset the target size whenever a new image is loaded.
  useEffect(() => {
    if (img) {
      setWidth(img.naturalWidth)
      setHeight(img.naturalHeight)
    } else {
      setWidth(0)
      setHeight(0)
    }
  }, [img])

  const aspect = img ? img.naturalWidth / Math.max(1, img.naturalHeight) : 1

  const applyWidth = (next: number) => {
    const safe = Math.max(1, Math.round(next))
    setWidth(safe)
    if (mode === 'fit') setHeight(Math.max(1, Math.round(safe / aspect)))
  }

  const applyHeight = (next: number) => {
    const safe = Math.max(1, Math.round(next))
    setHeight(safe)
    if (mode === 'fit') setWidth(Math.max(1, Math.round(safe * aspect)))
  }

  const scale = (factor: number) => {
    if (!img) return
    const w = Math.max(1, Math.round(img.naturalWidth * factor))
    setWidth(w)
    setHeight(Math.max(1, Math.round(img.naturalHeight * factor)))
  }

  const target = useMemo(() => {
    if (!img) return null
    let w = Math.max(1, Math.round(width))
    let h = Math.max(1, Math.round(height))
    if (noUpscale) {
      if (mode === 'fit') {
        // The aspect ratio is locked, so one dimension decides the other.
        if (w > img.naturalWidth) {
          w = img.naturalWidth
          h = Math.max(1, Math.round((img.naturalHeight * w) / img.naturalWidth))
        }
        if (h > img.naturalHeight) {
          h = img.naturalHeight
          w = Math.max(1, Math.round((img.naturalWidth * h) / img.naturalHeight))
        }
      } else {
        // Exact mode: shrink the whole target until it fits inside the source.
        const factor = Math.min(1, img.naturalWidth / w, img.naturalHeight / h)
        w = Math.max(1, Math.round(w * factor))
        h = Math.max(1, Math.round(h * factor))
      }
    }
    return { width: w, height: h }
  }, [img, width, height, noUpscale, mode])

  useEffect(() => {
    let cancelled = false
    if (!img || !target) {
      setBlob(null)
      return
    }
    const run = async () => {
      try {
        const canvas = createCanvas(target.width, target.height)
        const ctx = getContext(canvas)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, target.width, target.height)
        const result = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png'),
        )
        if (!cancelled) {
          setBlob(result)
          setError(result ? null : 'The browser could not encode the resized image.')
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be resized.')
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [img, target])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Resized image"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Resize mode"
            value={mode}
            onChange={(value) => {
              const next = value as ResizeMode
              setMode(next)
              if (next === 'fit' && img) {
                setHeight(Math.max(1, Math.round(width / aspect)))
              }
            }}
            options={[
              { value: 'fit', label: 'Fit — keep the aspect ratio' },
              { value: 'exact', label: 'Exact — stretch to these dimensions' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Width"
              value={width}
              onChange={applyWidth}
              min={1}
              suffix="px"
            />
            <NumberField
              label="Height"
              value={height}
              onChange={applyHeight}
              min={1}
              suffix="px"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Scale
              </span>
              {[0.5, 0.75, 1, 2].map((factor) => (
                <Button
                  key={factor}
                  size="sm"
                  variant="secondary"
                  disabled={!img}
                  onClick={() => scale(factor)}
                >
                  {factor * 100}%
                </Button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={noUpscale}
                  onChange={(event) => setNoUpscale(event.target.checked)}
                />
                Never enlarge
              </label>
            </div>
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to resize"
            hint="Everything is resized locally on a canvas"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {img ? `${img.naturalWidth} × ${img.naturalHeight}` : '…'}
              </span>
              <ResetButton onReset={reset} />
            </div>
          )}
          {fileError && <ErrorState message={fileError} onRetry={reset} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {img && target && (
            <StatRow>
              <StatBox label="Original" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox label="New size" value={`${target.width} × ${target.height}`} tone="blue" />
              <StatBox
                label="Change"
                value={`${Math.round((target.width / img.naturalWidth) * 100)}%`}
                tone="neutral"
              />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Resized image preview"
              caption={`${target?.width} × ${target?.height} pixels`}
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, 'png') : 'resized.png'}
            label="Download resized image"
          />
        </>
      }
    />
  )
}
