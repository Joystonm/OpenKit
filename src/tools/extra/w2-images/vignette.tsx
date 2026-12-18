import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { OUTPUT_EXTENSIONS, OUTPUT_LABELS } from '@/tools/images/lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SliderField,
} from '@/tools/images/lib/workspace'
import { vignetteFactor } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

/** Darken the edges of a picture with a radial vignette. */
export default function VignetteTool(_props: ToolComponentProps) {
  const [size, setSize] = useState(70)
  const [strength, setStrength] = useState(60)

  const {
    file,
    img,
    fileError,
    setFile,
    reset,
    blob,
    previewUrl,
    renderError,
    format,
    setFormat,
    quality,
    setQuality,
  } = useImagePipeline(
    (ctx, canvas, source) => {
      ctx.drawImage(source, 0, 0)

      const width = canvas.width
      const height = canvas.height
      const centreX = width / 2
      const centreY = height / 2
      const halfDiagonal = Math.hypot(width, height) / 2
      const radius = Math.max(1, halfDiagonal * (size / 100))

      // The gradient follows the same quadratic falloff as `vignetteFactor`.
      const gradient = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, radius)
      const stops = 16
      for (let step = 0; step <= stops; step += 1) {
        const t = step / stops
        const factor = vignetteFactor(t * radius, radius, strength / 100)
        gradient.addColorStop(t, `rgba(0, 0, 0, ${(1 - factor).toFixed(4)})`)
      }

      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    },
    [size, strength],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Vignetted image"
      inputAccent="blue"
      outputAccent="coral"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Vignette radius"
            value={size}
            onChange={setSize}
            min={10}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="How far the darkening reaches, measured from the centre of the picture."
          />
          <SliderField
            label="Vignette strength"
            value={strength}
            onChange={setStrength}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="How dark the corners get at the edge of the radius."
          />
          <FormatFields
            format={format}
            setFormat={setFormat}
            quality={quality}
            setQuality={setQuality}
          />
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to vignette"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to add a vignette to"
                className="max-h-[220px] max-w-full border-2 border-ink object-contain"
              />
            ) : undefined}
          </FileDrop>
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
          {renderError && <ErrorState message={renderError} onRetry={reset} />}
          {img && (
            <StatRow>
              <StatBox label="Original" value={`${img.naturalWidth} × ${img.naturalHeight}`} />
              <StatBox label="Radius" value={`${size}%`} tone="blue" />
              <StatBox label="Strength" value={`${strength}%`} tone="coral" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture with darkened edges"
              caption="Vignette preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'vignette.png'}
            label="Download vignetted image"
          />
        </>
      }
    />
  )
}
