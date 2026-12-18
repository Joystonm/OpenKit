import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { formatBytes, withExtension } from '@/utils/download'
import { OUTPUT_EXTENSIONS, OUTPUT_LABELS } from '@/tools/images/lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SliderField,
} from '@/tools/images/lib/workspace'
import { medianCutPalette, paletteToHexList, quantiseToPalette, rgbToHex } from './lib'
import type { PaletteColour } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

/** Reduce a picture to a small palette with median-cut quantisation. */
export default function ColorQuantizerTool(_props: ToolComponentProps) {
  const [colors, setColors] = useState(16)
  const [palette, setPalette] = useState<PaletteColour[]>([])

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

      const found = medianCutPalette(data.data, colors)
      const reduced = quantiseToPalette(data.data, found)

      const pixels = data.data
      for (let i = 0; i < reduced.length; i += 1) pixels[i] = reduced[i]
      ctx.putImageData(data, 0, 0)

      setPalette(found)
    },
    [colors],
  )

  const hexList = paletteToHexList(palette)

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Quantised image"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SliderField
            label="Number of colours"
            value={colors}
            onChange={setColors}
            min={2}
            max={64}
            step={1}
            format={(value) => `${value}`}
            hint="Median cut keeps splitting the widest band of colours until the palette is this big."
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
            label="Drop an image to quantise"
            hint="The pixels are processed on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to quantise"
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
              <StatBox label="Colours used" value={palette.length} tone="coral" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture reduced to a small palette"
              caption={`Quantised to ${palette.length} colour${palette.length === 1 ? '' : 's'}`}
            />
          )}

          <section aria-live="polite" className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">
              Palette
            </h3>
            {palette.length === 0 ? (
              <p className="hint">Drop an image to build its palette.</p>
            ) : (
              <>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {palette.map((colour) => {
                    const hex = rgbToHex(colour.r, colour.g, colour.b)
                    return (
                      <li
                        key={hex}
                        className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1"
                      >
                        <span
                          className="h-8 w-8 shrink-0 border-2 border-ink"
                          style={{ backgroundColor: hex }}
                          aria-hidden
                        />
                        <span className="min-w-0">
                          <span className="block font-mono text-xs">{hex}</span>
                          <span className="block text-[11px] text-ink-600">
                            {colour.count.toLocaleString()} px
                          </span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <CopyButton value={hexList.join('\n')} label="Copy hex codes" size="sm" />
                  <DownloadButton
                    value={hexList.join('\n')}
                    filename={file ? withExtension(file.name, 'txt') : 'palette.txt'}
                    label="Download palette"
                    size="sm"
                  />
                </div>
              </>
            )}
          </section>

          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'quantised.png'}
            label="Download quantised image"
          />
        </>
      }
    />
  )
}
