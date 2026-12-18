import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

/**
 * Make a colour transparent — the chroma-key trick used for green screens.
 *
 * Each pixel's distance from the key colour decides how transparent it
 * becomes. A tolerance widens the range of shades that count as the key
 * colour, and a softness slider fades the edge instead of cutting it hard.
 */
export default function ColorToAlphaTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [key, setKey] = useState('#00ff00')
  const [tolerance, setTolerance] = useState(40)
  const [softness, setSoftness] = useState(30)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [removed, setRemoved] = useState(0)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setRemoved(0)
      return
    }

    const run = async () => {
      try {
        const width = img.naturalWidth
        const height = img.naturalHeight

        const source = createCanvas(width, height)
        const sourceCtx = getContext(source)
        sourceCtx.drawImage(img, 0, 0)
        const image = sourceCtx.getImageData(0, 0, width, height)

        const colour = hexToRgb(key)
        const toleranceValue = tolerance / 100
        const softnessValue = softness / 100

        const data = image.data
        let cleared = 0
        for (let i = 0; i < data.length; i += 4) {
          const red = data[i]
          const green = data[i + 1]
          const blue = data[i + 2]

          // Distance in RGB space, normalised so 1 is the far corner of the
          // cube and roughly 0.44 is a fully opposite colour.
          const dr = (red - colour.r) / 255
          const dg = (green - colour.g) / 255
          const db = (blue - colour.b) / 255
          const distance = Math.sqrt(dr * dr + dg * dg + db * db)

          if (distance <= toleranceValue) {
            data[i + 3] = 0
            cleared += 1
          } else if (softnessValue > 0 && distance < toleranceValue + softnessValue) {
            // Fade the edge rather than cutting it, so the subject keeps a
            // soft border instead of a jagged one.
            const t = (distance - toleranceValue) / softnessValue
            data[i + 3] = Math.round(data[i + 3] * t)
          }
        }

        const out = createCanvas(width, height)
        const outCtx = getContext(out)
        outCtx.putImageData(image, 0, 0)

        const result = await encodeCanvas(out, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setRemoved(cleared)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The colour could not be removed.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, key, tolerance, softness])

  const total = img ? img.naturalWidth * img.naturalHeight : 0

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Picture with transparency"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <ColorField
            label="Colour to remove"
            value={key}
            onChange={setKey}
            hint="Pick the backdrop colour — green screen blue, for instance."
          />
          <SliderField
            label="Tolerance"
            value={tolerance}
            onChange={setTolerance}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="How far a colour may stray from the key and still count as the key."
          />
          <SliderField
            label="Soft edge"
            value={softness}
            onChange={setSoftness}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="Fades the border instead of cutting it hard."
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image with a flat backdrop"
            hint="A green screen or a plain studio background works best"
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
              <StatBox label="Original" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox label="Key colour" value={key} tone="coral" />
              <StatBox
                label="Pixels cleared"
                value={removed.toLocaleString()}
                tone="yellow"
                hint={total ? `${((removed / total) * 100).toFixed(1)}% of the picture` : undefined}
              />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview with the backdrop removed"
              caption="The checkerboard shows the pixels that became transparent"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={
              file ? `${file.name.replace(/\.[^.]+$/, '')}.png` : 'transparent.png'
            }
            label="Download PNG"
          />
        </>
      }
    />
  )
}

/** Parse a hex colour into its red, green and blue parts. */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((part) => part + part)
          .join('')
      : clean
  const value = Number.parseInt(full, 16)
  if (!Number.isFinite(value) || full.length !== 6) {
    return { r: 0, g: 0, b: 0 }
  }
  return {
    r: (value >> 16) & 0xff,
    g: (value >> 8) & 0xff,
    b: value & 0xff,
  }
}
