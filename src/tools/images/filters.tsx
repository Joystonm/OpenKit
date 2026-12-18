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
import { sharpen } from './lib/sharpen'

/** Blur or sharpen an image. */
export default function ImageFilters({ tool }: ToolComponentProps) {
  const isBlur = tool.id === 'image-blur'
  const { file, img, error: fileError, setFile, reset } = useImageFile()

  const [radius, setRadius] = useState(isBlur ? 8 : 1)
  const [amount, setAmount] = useState(120)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [blurSupported, setBlurSupported] = useState(true)

  const previewUrl = useBlobUrl(blob)

  // Not every browser can blur a canvas; check before claiming it worked.
  useEffect(() => {
    const probe = document.createElement('canvas')
    const probeContext = probe.getContext('2d')
    setBlurSupported(probeContext ? 'filter' in probeContext : false)
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!img) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        const canvas = createCanvas(img.naturalWidth, img.naturalHeight)
        const ctx = getContext(canvas)

        if (isBlur) {
          if (!blurSupported) {
            throw new Error(
              'This browser cannot blur a canvas (the `ctx.filter` API is missing). Try the Image Sharpen tool, which uses its own maths.',
            )
          }
          ctx.filter = `blur(${radius}px)`
          ctx.drawImage(img, 0, 0)
          ctx.filter = 'none'
        } else {
          ctx.drawImage(img, 0, 0)
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const sharpened = sharpen(pixels, amount / 100, Math.max(1, Math.round(radius)))
          ctx.putImageData(sharpened, 0, 0)
        }

        // JPEG cannot store transparency, and the blur fades the edges towards
        // it, so flatten onto white before encoding.
        if (format === 'jpeg') fillBehind(ctx, canvas.width, canvas.height)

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
          setError(
            cause instanceof Error ? cause.message : 'The filter could not be applied to this image.',
          )
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [img, isBlur, radius, amount, format, quality, blurSupported])

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle={isBlur ? 'Blurred image' : 'Sharpened image'}
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          {isBlur ? (
            <SliderField
              label="Blur radius"
              value={radius}
              onChange={setRadius}
              min={0}
              max={60}
              step={1}
              format={(value) => `${value}px`}
              hint="Pixels near the edge fade towards transparency because the blur samples outside the picture."
            />
          ) : (
            <>
              <SliderField
                label="Sharpening amount"
                value={amount}
                onChange={setAmount}
                min={0}
                max={300}
                step={5}
                format={(value) => `${value}%`}
                hint="An unsharp mask is applied: the difference between the picture and a blurred copy is added back."
              />
              <SliderField
                label="Mask radius"
                value={radius}
                onChange={setRadius}
                min={1}
                max={4}
                step={1}
                format={(value) => `${value}px`}
                hint="A wider radius keeps more fine detail, a narrow one is harsher."
              />
            </>
          )}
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
            label={isBlur ? 'Drop an image to blur' : 'Drop an image to sharpen'}
            hint="The pixels are processed on a canvas in this tab"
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
                label={isBlur ? 'Blur radius' : 'Sharpening'}
                value={isBlur ? `${radius}px` : `${amount}%`}
                tone="blue"
              />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt={isBlur ? 'Blurred image preview' : 'Sharpened image preview'}
              caption={isBlur ? 'Blurred preview' : 'Sharpened preview'}
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'image.png'}
            label={isBlur ? 'Download blurred image' : 'Download sharpened image'}
          />
        </>
      }
    />
  )
}
