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
import { luminance } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

/**
 * Remove the colour from a picture.
 *
 * The saturation is taken straight off the canvas filter when the browser
 * supports it, with a manual grey conversion as the fallback.
 */
export default function DesaturateTool(_props: ToolComponentProps) {
  const [amount, setAmount] = useState(100)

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
      const saturation = (100 - amount) / 100
      if (typeof ctx.filter === 'string') {
        ctx.filter = `saturate(${saturation.toFixed(3)})`
        ctx.drawImage(source, 0, 0)
        ctx.filter = 'none'
        return
      }
      // Fallback for browsers without the canvas filter property.
      ctx.drawImage(source, 0, 0)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const pixels = data.data
      for (let i = 0; i < pixels.length; i += 4) {
        const grey = luminance(pixels[i], pixels[i + 1], pixels[i + 2])
        pixels[i] = grey
        pixels[i + 1] = grey
        pixels[i + 2] = grey
      }
      ctx.putImageData(data, 0, 0)
    },
    [amount],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Desaturated image"
      inputAccent="yellow"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Colour to remove"
            value={amount}
            onChange={setAmount}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="100% leaves the picture completely grey, 0% keeps it as it is."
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
            label="Drop an image to desaturate"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to desaturate"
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
              <StatBox label="Colour removed" value={`${amount}%`} tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the image with its colour removed"
              caption="Desaturated preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'desaturated.png'}
            label="Download desaturated image"
          />
        </>
      }
    />
  )
}
