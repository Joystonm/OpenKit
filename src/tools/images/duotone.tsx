import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
  type OutputType,
} from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

/**
 * Map a picture onto a two-colour ramp.
 *
 * The luminance of every pixel decides where it sits between the shadow
 * colour and the highlight colour, which is the classic duotone treatment.
 * A blend slider lets the original colour show through.
 */
export default function DuotoneImageTool(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [shadow, setShadow] = useState('#171717')
  const [highlight, setHighlight] = useState('#FFE45C')
  const [blend, setBlend] = useState(100)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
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

        const shadowColour = hexToRgb(shadow)
        const highlightColour = hexToRgb(highlight)
        const amount = blend / 100

        const data = image.data
        for (let i = 0; i < data.length; i += 4) {
          const red = data[i]
          const green = data[i + 1]
          const blue = data[i + 2]

          // Rec. 601 luminance, the same weighting the eye uses.
          const luma = (0.299 * red + 0.587 * green + 0.114 * blue) / 255

          const toned = {
            r: shadowColour.r + (highlightColour.r - shadowColour.r) * luma,
            g: shadowColour.g + (highlightColour.g - shadowColour.g) * luma,
            b: shadowColour.b + (highlightColour.b - shadowColour.b) * luma,
          }

          data[i] = red + (toned.r - red) * amount
          data[i + 1] = green + (toned.g - green) * amount
          data[i + 2] = blue + (toned.b - blue) * amount
        }

        const out = createCanvas(width, height)
        const outCtx = getContext(out)
        outCtx.putImageData(image, 0, 0)

        const result = await encodeCanvas(
          out,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The duotone could not be created.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, shadow, highlight, blend, format, quality])

  return (
    <ToolShell
      inputTitle="Picture"
      outputTitle="Duotone"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <ColorField label="Shadow colour" value={shadow} onChange={setShadow} />
          <ColorField label="Highlight colour" value={highlight} onChange={setHighlight} />
          <SliderField
            label="Duotone strength"
            value={blend}
            onChange={setBlend}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="At 0% the picture is untouched; at 100% it is fully duotone."
          />
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={[
              { value: 'png', label: 'PNG — lossless' },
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
            label="Drop an image to duotone"
            hint="Luminance decides where each pixel sits on the colour ramp"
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
              <StatBox
                label="Ramp"
                value={`${shadow} → ${highlight}`}
                tone="coral"
                hint="shadow to highlight"
              />
              <StatBox label="Strength" value={`${blend}%`} tone="yellow" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview src={previewUrl} alt="Duotone preview" caption="Duotone preview" />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={
              file
                ? `${file.name.replace(/\.[^.]+$/, '')}.${OUTPUT_EXTENSIONS[format]}`
                : `duotone.${OUTPUT_EXTENSIONS[format]}`
            }
            label="Download duotone image"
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
