import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  fillBehind,
  getContext,
  OUTPUT_EXTENSIONS,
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

/** Turn a picture into chunky pixels. */
export default function ImagePixelator(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [block, setBlock] = useState(10)
  const [mode, setMode] = useState<'average' | 'sample'>('average')
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [grid, setGrid] = useState({ cols: 0, rows: 0 })
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setGrid({ cols: 0, rows: 0 })
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        const sourceCanvas = createCanvas(width, height)
        const sourceCtx = getContext(sourceCanvas)
        sourceCtx.drawImage(img, 0, 0)
        const pixels = sourceCtx.getImageData(0, 0, width, height)

        const cols = Math.ceil(width / block)
        const rows = Math.ceil(height / block)
        // The result keeps the exact size of the source picture.
        const out = createCanvas(width, height)
        const outCtx = getContext(out)
        outCtx.clearRect(0, 0, out.width, out.height)

        for (let cy = 0; cy < rows; cy += 1) {
          for (let cx = 0; cx < cols; cx += 1) {
            const x0 = cx * block
            const y0 = cy * block
            const x1 = Math.min(width, x0 + block)
            const y1 = Math.min(height, y0 + block)

            let red = 0
            let green = 0
            let blue = 0
            let alpha = 0

            if (mode === 'sample') {
              const sx = Math.min(width - 1, x0 + Math.floor((x1 - x0) / 2))
              const sy = Math.min(height - 1, y0 + Math.floor((y1 - y0) / 2))
              const offset = (sy * width + sx) * 4
              red = pixels.data[offset]
              green = pixels.data[offset + 1]
              blue = pixels.data[offset + 2]
              alpha = pixels.data[offset + 3] / 255
            } else {
              // Average the block, weighting each pixel by its own alpha so
              // transparent areas do not drag the colour towards black.
              let pr = 0
              let pg = 0
              let pb = 0
              let pa = 0
              let count = 0
              for (let y = y0; y < y1; y += 1) {
                for (let x = x0; x < x1; x += 1) {
                  const offset = (y * width + x) * 4
                  const weight = pixels.data[offset + 3] / 255
                  pr += pixels.data[offset] * weight
                  pg += pixels.data[offset + 1] * weight
                  pb += pixels.data[offset + 2] * weight
                  pa += weight
                  count += 1
                }
              }
              if (count === 0) continue
              alpha = pa / count
              if (pa > 0) {
                red = pr / pa
                green = pg / pa
                blue = pb / pa
              }
            }

            if (alpha <= 0) continue

            outCtx.fillStyle = `rgba(${Math.round(red)}, ${Math.round(green)}, ${Math.round(
              blue,
            )}, ${alpha})`
            outCtx.fillRect(x0, y0, x1 - x0, y1 - y0)
          }
        }

        // JPEG cannot store transparency, so flatten the result.
        if (format === 'jpeg') fillBehind(outCtx, out.width, out.height)

        const result = await encodeCanvas(
          out,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(result)
          setGrid({ cols, rows })
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The image could not be pixelated.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, block, mode, format, quality])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Pixelated image"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Pixel size"
            value={block}
            onChange={setBlock}
            min={2}
            max={40}
            step={1}
            format={(value) => `${value}px`}
            hint="Every block of this size is replaced by one solid colour."
          />
          <SelectField
            label="Colour of each block"
            value={mode}
            onChange={(value) => setMode(value as 'average' | 'sample')}
            options={[
              { value: 'average', label: 'Average of the block' },
              { value: 'sample', label: 'Centre pixel of the block' },
            ]}
          />
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'png', label: 'PNG — lossless, keeps transparency' },
              { value: 'jpeg', label: 'JPEG — smaller' },
              { value: 'webp', label: 'WebP — smallest' },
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
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to pixelate"
            hint="The picture is reduced to blocks of colour and drawn back at the same size"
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
          {img && (
            <StatRow>
              <StatBox
                label="Original"
                value={`${img.naturalWidth} × ${img.naturalHeight}`}
              />
              <StatBox
                label="Grid"
                value={grid.cols ? `${grid.cols} × ${grid.rows} blocks` : '—'}
                tone="coral"
              />
              <StatBox label="Pixel size" value={`${block}px`} tone="yellow" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Pixelated image preview"
              caption="Pixelated preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'pixelated.png'}
            label="Download pixelated image"
          />
        </>
      }
    />
  )
}
