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
import { applyBrightnessContrast } from './lib'
import { BeforeAfter, FormatFields, useImagePipeline } from './workspace'

/** Adjust brightness and contrast, with a before/after comparison. */
export default function BrightnessContrastTool(_props: ToolComponentProps) {
  const [brightness, setBrightness] = useState(0)
  const [contrast, setContrast] = useState(0)
  const [split, setSplit] = useState(50)

  const {
    file,
    img,
    originalUrl,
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
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const pixels = data.data
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = applyBrightnessContrast(pixels[i], brightness, contrast)
        pixels[i + 1] = applyBrightnessContrast(pixels[i + 1], brightness, contrast)
        pixels[i + 2] = applyBrightnessContrast(pixels[i + 2], brightness, contrast)
      }
      ctx.putImageData(data, 0, 0)
    },
    [brightness, contrast],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Adjusted image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Brightness"
            value={brightness}
            onChange={setBrightness}
            min={-100}
            max={100}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}%`}
            hint="Negative values darken the picture, positive values lighten it."
          />
          <SliderField
            label="Contrast"
            value={contrast}
            onChange={setContrast}
            min={-100}
            max={100}
            step={1}
            format={(value) => `${value > 0 ? '+' : ''}${value}%`}
            hint="Contrast pivots around mid grey, so the highlights and shadows spread apart."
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
            label="Drop an image to adjust"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to adjust"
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
              <StatBox label="Brightness" value={`${brightness > 0 ? '+' : ''}${brightness}%`} tone="yellow" />
              <StatBox label="Contrast" value={`${contrast > 0 ? '+' : ''}${contrast}%`} tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="yellow" />
            </StatRow>
          )}
          {previewUrl && originalUrl && (
            <BeforeAfter
              beforeSrc={originalUrl}
              afterSrc={previewUrl}
              beforeAlt="The original picture before it was adjusted"
              afterAlt="The picture after brightness and contrast were applied"
              split={split}
              onSplit={setSplit}
            />
          )}
          {previewUrl && !originalUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture after brightness and contrast were applied"
              caption="Adjusted preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'adjusted.png'}
            label="Download adjusted image"
          />
        </>
      }
    />
  )
}
