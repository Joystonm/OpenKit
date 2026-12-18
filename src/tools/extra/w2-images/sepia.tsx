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
import { sepiaPixel } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

/** Give a picture a warm sepia tone. */
export default function SepiaTool(_props: ToolComponentProps) {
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
      ctx.drawImage(source, 0, 0)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const pixels = data.data
      const strength = amount / 100
      for (let i = 0; i < pixels.length; i += 4) {
        const toned = sepiaPixel(
          { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2] },
          strength,
        )
        pixels[i] = toned.r
        pixels[i + 1] = toned.g
        pixels[i + 2] = toned.b
      }
      ctx.putImageData(data, 0, 0)
    },
    [amount],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Sepia image"
      inputAccent="coral"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Sepia strength"
            value={amount}
            onChange={setAmount}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
            hint="The tone is blended with the original picture, so 0% changes nothing."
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
            label="Drop an image to tone"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to tone sepia"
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
              <StatBox label="Sepia" value={`${amount}%`} tone="coral" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture with a sepia tone"
              caption="Sepia preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'sepia.png'}
            label="Download sepia image"
          />
        </>
      }
    />
  )
}
