import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage, withExtension } from '@/utils/download'
import { createCanvas, drawImageFitted, getContext } from './lib/canvas'
import { createZip } from './lib/zip'
import {
  DownloadBlobButton,
  NumberField,
  ResetButton,
  SelectField,
  SliderField,
} from './lib/workspace'
import type { OutputType } from './lib/canvas'

type Mode = 'percent' | 'width' | 'exact'

interface BatchItem {
  file: File
  img: HTMLImageElement
  outputName: string
  outputSize: number
  outputWidth: number
  outputHeight: number
}

/** Resize a whole folder of pictures at once. */
export default function BatchImageResizer(_props: ToolComponentProps) {
  const [files, setFiles] = useState<File[]>([])
  const [items, setItems] = useState<BatchItem[]>([])
  const [zip, setZip] = useState<Blob | null>(null)
  const [mode, setMode] = useState<Mode>('width')
  const [width, setWidth] = useState(1280)
  const [height, setHeight] = useState(720)
  const [percent, setPercent] = useState(50)
  const [neverEnlarge, setNeverEnlarge] = useState(true)
  const [format, setFormat] = useState<OutputType>('jpeg')
  const [quality, setQuality] = useState(85)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!files.length) {
      setItems([])
      setZip(null)
      return
    }

    const run = async () => {
      setBusy(true)
      try {
        const results: BatchItem[] = []
        const entries: Array<{ name: string; data: Blob }> = []

        for (const file of files) {
          const url = URL.createObjectURL(file)
          let img: HTMLImageElement
          try {
            img = await loadImage(url)
          } catch {
            throw new Error(`“${file.name}” could not be decoded as an image.`)
          } finally {
            URL.revokeObjectURL(url)
          }
          if (cancelled) return

          const originalWidth = img.naturalWidth
          const originalHeight = img.naturalHeight

          let targetWidth = originalWidth
          let targetHeight = originalHeight
          if (mode === 'percent') {
            targetWidth = Math.max(1, Math.round((originalWidth * percent) / 100))
            targetHeight = Math.max(1, Math.round((originalHeight * percent) / 100))
          } else if (mode === 'width') {
            targetWidth = Math.max(1, Math.round(width))
            targetHeight = Math.max(1, Math.round((originalHeight * targetWidth) / originalWidth))
          } else {
            targetWidth = Math.max(1, Math.round(width))
            targetHeight = Math.max(1, Math.round(height))
          }

          if (neverEnlarge && (targetWidth > originalWidth || targetHeight > originalHeight)) {
            // Scale the target down so it fits inside the original picture.
            const factor = Math.min(
              1,
              originalWidth / targetWidth,
              originalHeight / targetHeight,
            )
            targetWidth = Math.max(1, Math.round(targetWidth * factor))
            targetHeight = Math.max(1, Math.round(targetHeight * factor))
          }

          const canvas = createCanvas(targetWidth, targetHeight)
          const ctx = getContext(canvas)
          if (format === 'jpeg') {
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, targetWidth, targetHeight)
          }
          if (mode === 'exact') {
            ctx.drawImage(img, 0, 0, targetWidth, targetHeight)
          } else {
            drawImageFitted(ctx, img, 0, 0, targetWidth, targetHeight, 'cover')
          }

          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(
              (b) => resolve(b),
              format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg',
              format === 'png' ? undefined : quality / 100,
            ),
          )
          if (!blob) throw new Error(`“${file.name}” could not be encoded.`)

          const outputName = withExtension(file.name, format === 'jpeg' ? 'jpg' : format)
          results.push({
            file,
            img,
            outputName,
            outputSize: blob.size,
            outputWidth: targetWidth,
            outputHeight: targetHeight,
          })
          entries.push({ name: outputName, data: blob })
        }

        const archive = await createZip(entries)
        if (!cancelled) {
          setItems(results)
          setZip(archive)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setItems([])
          setZip(null)
          setError(cause instanceof Error ? cause.message : 'The batch could not be processed.')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [files, mode, width, height, percent, neverEnlarge, format, quality])

  const originalTotal = items.reduce((sum, item) => sum + item.file.size, 0)
  const outputTotal = items.reduce((sum, item) => sum + item.outputSize, 0)
  const saved = originalTotal
    ? Math.round(((originalTotal - outputTotal) / originalTotal) * 100)
    : 0

  return (
    <ToolShell
      inputTitle="Pictures"
      outputTitle="Resized pictures"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Resize mode"
            value={mode}
            onChange={(value) => setMode(value as Mode)}
            options={[
              { value: 'width', label: 'Set the width' },
              { value: 'percent', label: 'Percentage of the original' },
              { value: 'exact', label: 'Exact width and height' },
            ]}
          />
          {mode === 'percent' ? (
            <SliderField
              label="Scale"
              value={percent}
              onChange={setPercent}
              min={5}
              max={200}
              step={5}
              format={(value) => `${value}%`}
            />
          ) : (
            <>
              <NumberField
                label="Width"
                value={width}
                onChange={setWidth}
                min={1}
                max={8000}
                suffix="px"
              />
              {mode === 'exact' && (
                <NumberField
                  label="Height"
                  value={height}
                  onChange={setHeight}
                  min={1}
                  max={8000}
                  suffix="px"
                />
              )}
            </>
          )}
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'jpeg', label: 'JPEG — smallest' },
              { value: 'png', label: 'PNG — lossless' },
              { value: 'webp', label: 'WebP — good and small' },
            ]}
          />
          {format !== 'png' && (
            <SliderField
              label="Quality"
              value={quality}
              onChange={setQuality}
              min={10}
              max={100}
              step={1}
              format={(value) => `${value}%`}
            />
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={neverEnlarge}
              onChange={(event) => setNeverEnlarge(event.target.checked)}
            />
            Never enlarge a picture
          </label>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(next) => setFiles((current) => [...current, ...next])}
            accept="image/*"
            multiple
            label="Drop several pictures"
            hint="Every picture is resized with the same settings and packed into a zip"
          />
          {files.length > 0 && (
            <>
              <ul className="flex flex-col gap-1 text-xs">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="truncate font-mono">
                    {file.name} · {formatBytes(file.size)}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <ResetButton
                  onReset={() => {
                    setFiles([])
                    setItems([])
                    setZip(null)
                    setError(null)
                  }}
                  label="Remove all pictures"
                />
              </div>
            </>
          )}
          {error && <ErrorState message={error} />}
        </>
      }
      output={
        <>
          {items.length > 0 && (
            <StatRow>
              <StatBox label="Pictures" value={String(items.length)} tone="yellow" />
              <StatBox label="Original total" value={formatBytes(originalTotal)} />
              <StatBox label="New total" value={formatBytes(outputTotal)} tone="mint" />
              <StatBox
                label="Saved"
                value={`${saved}%`}
                tone={saved > 0 ? 'mint' : 'coral'}
                hint={saved > 0 ? undefined : 'Lower the quality or the size to save more.'}
              />
            </StatRow>
          )}
          {busy && <p className="hint">Resizing the pictures…</p>}
          {items.length > 0 && (
            <details className="card-brutal p-3">
              <summary className="cursor-pointer font-display text-sm font-bold">
                Resized pictures ({items.length})
              </summary>
              <ul className="mt-3 flex flex-col gap-2">
                {items.map((item) => (
                  <li
                    key={item.outputName}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-200 pb-2"
                  >
                    <span className="min-w-0 truncate font-mono text-xs">{item.outputName}</span>
                    <span className="font-mono text-[10px] text-ink-600">
                      {item.img.naturalWidth} × {item.img.naturalHeight} → {item.outputWidth} ×{' '}
                      {item.outputHeight} · {formatBytes(item.outputSize)}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {zip && (
            <>
              <p className="hint">
                Everything is packed into one zip file ({formatBytes(zip.size)}).
              </p>
              <DownloadBlobButton
                blob={zip}
                filename="resized-images.zip"
                label="Download resized pictures (zip)"
                variant="primary"
              />
            </>
          )}
        </>
      }
    />
  )
}
