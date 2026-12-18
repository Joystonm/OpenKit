import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { createCanvas, getContext, OUTPUT_EXTENSIONS, OUTPUT_LABELS } from '@/tools/images/lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useImageFile,
} from '@/tools/images/lib/workspace'
import { hexToRgb, luminance, maskAlpha } from './lib'
import { FormatFields, useCanvasPipeline, useOutputFormat } from './workspace'

type BaseMode = 'image' | 'colour'

/** Apply one picture as a luminance mask over another picture or a colour. */
export default function MaskApplierTool(_props: ToolComponentProps) {
  const base = useImageFile()
  const mask = useImageFile()
  const { format, setFormat, quality, setQuality } = useOutputFormat('png')

  const [baseMode, setBaseMode] = useState<BaseMode>('image')
  const [baseColour, setBaseColour] = useState('#78A9FF')
  const [background, setBackground] = useState('#FFFFFF')
  const [opacity, setOpacity] = useState(100)
  const [invert, setInvert] = useState(false)

  // The mask picture sets the size of the output; the base picture is scaled
  // onto it.
  const source = baseMode === 'image' ? (base.img ?? mask.img) : mask.img

  const { blob, previewUrl, error } = useCanvasPipeline({
    img: source,
    format,
    quality,
    deps: [base.img, mask.img, baseMode, baseColour, background, opacity, invert],
    render: (ctx, canvas) => {
      const width = canvas.width
      const height = canvas.height

      const content = createCanvas(width, height)
      const contentCtx = getContext(content)
      if (baseMode === 'colour') {
        contentCtx.fillStyle = baseColour
        contentCtx.fillRect(0, 0, width, height)
      } else if (base.img) {
        contentCtx.drawImage(base.img, 0, 0, width, height)
      }

      const maskCanvas = createCanvas(width, height)
      const maskCtx = getContext(maskCanvas)
      if (mask.img) maskCtx.drawImage(mask.img, 0, 0, width, height)
      const maskPixels = maskCtx.getImageData(0, 0, width, height).data
      const contentPixels = contentCtx.getImageData(0, 0, width, height).data

      const backdrop = hexToRgb(background)
      const output = ctx.createImageData(width, height)
      const out = output.data

      for (let i = 0; i < out.length; i += 4) {
        const alpha = mask.img
          ? maskAlpha(
              luminance(maskPixels[i], maskPixels[i + 1], maskPixels[i + 2]),
              opacity / 100,
              invert,
            )
          : 1
        out[i] = contentPixels[i] * alpha + backdrop.r * (1 - alpha)
        out[i + 1] = contentPixels[i + 1] * alpha + backdrop.g * (1 - alpha)
        out[i + 2] = contentPixels[i + 2] * alpha + backdrop.b * (1 - alpha)
        out[i + 3] = 255
      }

      ctx.putImageData(output, 0, 0)
    },
  })

  return (
    <ToolShell
      inputTitle="Picture and mask"
      outputTitle="Masked result"
      inputAccent="coral"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="What is being masked"
            value={baseMode}
            onChange={(value) => setBaseMode(value as BaseMode)}
            options={[
              { value: 'image', label: 'A picture' },
              { value: 'colour', label: 'A flat colour' },
            ]}
          />
          {baseMode === 'colour' ? (
            <ColorField label="Masked colour" value={baseColour} onChange={setBaseColour} />
          ) : (
            <div />
          )}
          <ColorField
            label="Background colour"
            value={background}
            onChange={setBackground}
            hint="Shows through where the mask is dark."
          />
          <SliderField
            label="Mask opacity"
            value={opacity}
            onChange={setOpacity}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
          />
          <div className="flex flex-col gap-2">
            <span className="label">Mask direction</span>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink"
                checked={invert}
                onChange={(event) => setInvert(event.target.checked)}
              />
              Invert the mask (black becomes white)
            </label>
            <p className="hint">
              The mask is stretched over the picture, so white areas show the picture and
              black areas show the background.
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
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">
              Picture (or colour)
            </h3>
            <FileDrop
              onFiles={(files) => void base.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the picture to mask"
              hint="This is the content the mask is applied to"
            >
              {base.img ? (
                <img
                  src={base.url ?? ''}
                  alt="The picture that will be masked"
                  className="max-h-[200px] max-w-full border-2 border-ink object-contain"
                />
              ) : undefined}
            </FileDrop>
            {base.file && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{base.file.name}</span>
                <ResetButton onReset={base.reset} label="Clear" />
              </div>
            )}
            {base.error && <ErrorState message={base.error} onRetry={base.reset} />}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">
              Luminance mask
            </h3>
            <FileDrop
              onFiles={(files) => void mask.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the mask picture"
              hint="Its brightness decides what stays visible"
            >
              {mask.img ? (
                <img
                  src={mask.url ?? ''}
                  alt="The mask picture whose brightness controls the mask"
                  className="max-h-[200px] max-w-full border-2 border-ink object-contain"
                />
              ) : undefined}
            </FileDrop>
            {mask.file && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{mask.file.name}</span>
                <ResetButton onReset={mask.reset} label="Clear" />
              </div>
            )}
            {mask.error && <ErrorState message={mask.error} onRetry={mask.reset} />}
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {source && (
            <StatRow>
              <StatBox label="Output size" value={`${source.naturalWidth} × ${source.naturalHeight}`} />
              <StatBox label="Mask opacity" value={`${opacity}%`} tone="coral" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl ? (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture with the luminance mask applied"
              caption="Masked result"
            />
          ) : (
            <p className="hint">
              Drop a mask picture — and a picture to mask — to see the result.
            </p>
          )}
          <DownloadBlobButton
            blob={blob}
            filename={
              base.file
                ? withExtension(base.file.name, OUTPUT_EXTENSIONS[format])
                : mask.file
                  ? withExtension(mask.file.name, OUTPUT_EXTENSIONS[format])
                  : 'masked.png'
            }
            label="Download masked image"
          />
        </>
      }
    />
  )
}
