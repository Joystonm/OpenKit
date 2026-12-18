import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import {
  drawImageToCanvas,
  encodeCanvas,
  fillBehind,
  getContext,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
} from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'
import type { OutputType } from './lib/canvas'

/** Compress an image by re-encoding it at a lower quality. */
export default function ImageCompressor(_props: ToolComponentProps) {
  const { file, img, error: fileError, loading, setFile, reset } = useImageFile()
  const [format, setFormat] = useState<OutputType>('jpeg')
  const [quality, setQuality] = useState(80)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setError(null)
      return
    }

    const run = async () => {
      setBusy(true)
      try {
        const canvas = drawImageToCanvas(img)
        // JPEG cannot store transparency, so flatten onto white first.
        if (format === 'jpeg') {
          fillBehind(getContext(canvas), canvas.width, canvas.height)
        }
        const type = OUTPUT_TYPES[format]
        // PNG is lossless: the quality slider does not apply to it.
        const result = await encodeCanvas(canvas, type, format === 'png' ? undefined : quality / 100)
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be compressed.')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, format, quality])

  const originalSize = file?.size ?? 0
  const saved = blob && originalSize ? originalSize - blob.size : 0
  const savedPercent = blob && originalSize ? Math.round((saved / originalSize) * 100) : 0

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Compressed image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'jpeg', label: 'JPEG — best for photos' },
              { value: 'webp', label: 'WebP — smallest files' },
              { value: 'png', label: 'PNG — lossless' },
            ]}
            hint={format === 'png' ? 'PNG is lossless, so the quality slider below has no effect.' : undefined}
          />
          <SliderField
            label="Quality"
            value={quality}
            onChange={setQuality}
            min={10}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            disabled={format === 'png'}
            hint={
              format === 'png'
                ? undefined
                : 'Lower quality means a smaller file. 80% is a good balance for most photos.'
            }
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to compress"
            hint="PNG, JPEG, WebP, AVIF or GIF — processed in your browser"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">{file.name}</span>
              <ResetButton onReset={reset} />
            </div>
          )}
          {fileError && <ErrorState message={fileError} onRetry={reset} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {file && !error && (
            <StatRow>
              <StatBox label="Original" value={formatBytes(originalSize)} />
              <StatBox
                label="Compressed"
                value={busy ? '…' : formatBytes(blob?.size ?? 0)}
                tone="mint"
              />
              <StatBox
                label="Saved"
                value={busy ? '…' : `${savedPercent}%`}
                tone={savedPercent > 0 ? 'yellow' : 'neutral'}
                hint={saved > 0 ? `${formatBytes(saved)} lighter` : 'Not smaller than the original'}
              />
              <StatBox
                label="Dimensions"
                value={img ? `${img.naturalWidth} × ${img.naturalHeight}` : '—'}
              />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Compressed image preview"
              caption={`${OUTPUT_LABELS[format]} · ${formatBytes(blob?.size ?? 0)}`}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <DownloadBlobButton
              blob={blob}
              filename={`${(file?.name ?? 'image').replace(/\.[^.]+$/, '')}-compressed.${format === 'jpeg' ? 'jpg' : format}`}
              label="Download compressed image"
            />
          </div>
          {!file && !loading && (
            <p className="hint">
              Drop an image on the left. The file never leaves your device — everything runs on a
              canvas in this tab.
            </p>
          )}
        </>
      }
    />
  )
}
