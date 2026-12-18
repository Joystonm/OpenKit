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
  SelectField,
} from '@/tools/images/lib/workspace'
import { bayerMatrix, floydSteinbergDither, orderedDither } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

type DitherMode = 'bayer2' | 'bayer4' | 'bayer8' | 'floyd'

const MODE_LABELS: Record<DitherMode, string> = {
  bayer2: 'Bayer 2×2 — fastest, coarsest',
  bayer4: 'Bayer 4×4 — the classic ordered matrix',
  bayer8: 'Bayer 8×8 — finest ordered matrix',
  floyd: 'Floyd–Steinberg — error diffusion',
}

/** Convert a picture to 1-bit black and white. */
export default function DitherConverterTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<DitherMode>('floyd')
  const [invert, setInvert] = useState(false)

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
      const data = ctx.getImageData(0, 0, width, height)

      const dithered =
        mode === 'floyd'
          ? floydSteinbergDither(data.data, width, height, invert)
          : orderedDither(data.data, width, height, Number(mode.slice(5)) as 2 | 4 | 8, invert)

      const pixels = data.data
      for (let i = 0; i < dithered.length; i += 1) pixels[i] = dithered[i]
      ctx.putImageData(data, 0, 0)
    },
    [mode, invert],
  )

  const matrixSize = mode === 'floyd' ? 0 : Number(mode.slice(5))

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Dithered image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Dithering method"
            value={mode}
            onChange={(value) => setMode(value as DitherMode)}
            options={(Object.keys(MODE_LABELS) as DitherMode[]).map((key) => ({
              value: key,
              label: MODE_LABELS[key],
            }))}
            hint="Ordered dithering uses a fixed threshold matrix; error diffusion pushes the rounding error into the pixels that follow."
          />
          <div className="flex flex-col gap-2">
            <span className="label">Invert</span>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink"
                checked={invert}
                onChange={(event) => setInvert(event.target.checked)}
              />
              Swap black and white
            </label>
            <p className="hint">
              The picture is first turned grey, then every pixel is either pure black or
              pure white.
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
            label="Drop an image to dither"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to dither"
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
              <StatBox
                label="Method"
                value={mode === 'floyd' ? 'Floyd–Steinberg' : `Bayer ${matrixSize}×${matrixSize}`}
                tone="yellow"
              />
              <StatBox label="Colours" value="2 (black & white)" tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {matrixSize > 0 && (
            <p className="hint">
              The threshold matrix holds {bayerMatrix(matrixSize as 2 | 4 | 8).length} distinct
              levels.
            </p>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture dithered to black and white"
              caption="1-bit dithered preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'dithered.png'}
            label="Download dithered image"
          />
        </>
      }
    />
  )
}
