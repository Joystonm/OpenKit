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
} from '@/tools/images/lib/workspace'
import { invertValue } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

/** Invert every colour channel of a picture. */
export default function InvertColorsTool(_props: ToolComponentProps) {
  const [keepAlpha, setKeepAlpha] = useState(true)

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
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = invertValue(pixels[i])
        pixels[i + 1] = invertValue(pixels[i + 1])
        pixels[i + 2] = invertValue(pixels[i + 2])
        if (!keepAlpha) pixels[i + 3] = 255
      }
      ctx.putImageData(data, 0, 0)
    },
    [keepAlpha],
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Inverted image"
      inputAccent="blue"
      outputAccent="coral"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span className="label">Transparency</span>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink"
                checked={keepAlpha}
                onChange={(event) => setKeepAlpha(event.target.checked)}
              />
              Keep the transparent areas transparent
            </label>
            <p className="hint">
              When this is off the result is a solid rectangle with no transparent
              pixels left.
            </p>
          </div>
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
            label="Drop an image to invert"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to invert"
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
              <StatBox label="Channels" value="All inverted" tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="coral" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture with every colour inverted"
              caption="Inverted preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'inverted.png'}
            label="Download inverted image"
          />
        </>
      }
    />
  )
}
