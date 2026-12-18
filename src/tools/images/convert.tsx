import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
  supportsEncodeType,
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
import type { OutputType } from './lib/canvas'

/** The format each catalogue entry is locked to, if any. */
const FIXED_FORMAT: Record<string, OutputType> = {
  'png-to-jpg': 'jpeg',
  'jpg-to-png': 'png',
  'webp-converter': 'webp',
  'avif-converter': 'avif',
}

const ALL_FORMATS: OutputType[] = ['jpeg', 'png', 'webp', 'avif']

/** Convert an image between PNG, JPEG, WebP and AVIF. */
export default function ImageConverter({ tool }: ToolComponentProps) {
  const fixed = FIXED_FORMAT[tool.id]
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [format, setFormat] = useState<OutputType>(fixed ?? 'webp')
  const [quality, setQuality] = useState(85)
  const [background, setBackground] = useState('#ffffff')
  const [avifSupported, setAvifSupported] = useState<boolean | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    if (fixed) setFormat(fixed)
  }, [fixed])

  useEffect(() => {
    let cancelled = false
    void supportsEncodeType(OUTPUT_TYPES.avif).then((supported) => {
      if (!cancelled) setAvifSupported(supported)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      setError(null)
      return
    }

    const run = async () => {
      try {
        const canvas = createCanvas(img.naturalWidth, img.naturalHeight)
        const ctx = getContext(canvas)
        // JPEG has no alpha channel, so flatten onto a solid background.
        if (format === 'jpeg') {
          ctx.fillStyle = background
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        }
        ctx.drawImage(img, 0, 0)
        const result = await encodeCanvas(
          canvas,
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
          setError(cause instanceof Error ? cause.message : 'The image could not be converted.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, format, quality, background])

  const avifBlocked = format === 'avif' && avifSupported === false
  const formatOptions = ALL_FORMATS.map((value) => ({
    value,
    label: OUTPUT_LABELS[value],
  })).filter((option) => avifSupported !== false || option.value !== 'avif')

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Converted image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          <SelectField
            label="Output format"
            value={format}
            onChange={(value) => setFormat(value as OutputType)}
            options={formatOptions}
            disabled={Boolean(fixed)}
            hint={
              fixed
                ? 'This tool always outputs the same format.'
                : 'Choose the format you want to convert into.'
            }
          />
          {format === 'jpeg' && (
            <ColorField
              label="Background"
              value={background}
              onChange={setBackground}
              hint="JPEG cannot store transparency, so transparent areas are filled with this colour."
            />
          )}
          {format !== 'png' && (
            <SliderField
              label="Quality"
              value={quality}
              onChange={setQuality}
              min={10}
              max={100}
              step={1}
              format={(value) => `${value}%`}
              hint="Lower quality means a smaller file."
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to convert"
            hint="The conversion happens on a canvas in this tab"
          />
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">
                {file.name} · {file.type || 'unknown type'}
              </span>
              <ResetButton onReset={reset} />
            </div>
          )}
          {fileError && <ErrorState message={fileError} onRetry={reset} />}
          {avifSupported === false && (
            <p className="hint">
              This browser cannot encode AVIF, so that option is hidden. Chrome, Edge and Firefox 120+
              support AVIF output.
            </p>
          )}
        </>
      }
      output={
        <>
          {avifBlocked && (
            <ErrorState
              title="AVIF is not supported here"
              message="This browser cannot encode AVIF images. Pick WebP or JPEG instead — both are smaller than PNG for most photos."
            />
          )}
          {error && !avifBlocked && <ErrorState message={error} />}
          {img && (
            <StatRow>
              <StatBox label="Source" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="Source size" value={formatBytes(file?.size ?? 0)} />
              <StatBox label="Result size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && !avifBlocked && (
            <ImagePreview
              src={previewUrl}
              alt="Converted image preview"
              caption={`${OUTPUT_LABELS[format]} · ${formatBytes(blob?.size ?? 0)}`}
            />
          )}
          <DownloadBlobButton
            blob={avifBlocked ? null : blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : `converted.${OUTPUT_EXTENSIONS[format]}`}
            label={`Download ${OUTPUT_LABELS[format]}`}
          />
        </>
      }
    />
  )
}
