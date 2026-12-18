import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import { OUTPUT_EXTENSIONS, OUTPUT_LABELS } from '@/tools/images/lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
} from '@/tools/images/lib/workspace'
import { traceRoundRect } from './lib'
import { FormatFields, useImagePipeline } from './workspace'

type FrameMode = 'border' | 'padding'
type FrameStyle = 'solid' | 'gradient'
type GradientDirection = 'vertical' | 'horizontal' | 'diagonal'

/** Add a border or a padding mat around a picture. */
export default function FrameAdderTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<FrameMode>('padding')
  const [style, setStyle] = useState<FrameStyle>('solid')
  const [width, setWidth] = useState(24)
  const [radius, setRadius] = useState(0)
  const [frameColour, setFrameColour] = useState('#171717')
  const [secondColour, setSecondColour] = useState('#78A9FF')
  const [direction, setDirection] = useState<GradientDirection>('vertical')
  const [background, setBackground] = useState('#F7F5EF')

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
      const imageWidth = source.naturalWidth
      const imageHeight = source.naturalHeight
      const canvasWidth = canvas.width
      const canvasHeight = canvas.height

      const makeGradient = () => {
        const gradient =
          direction === 'horizontal'
            ? ctx.createLinearGradient(0, 0, canvasWidth, 0)
            : direction === 'diagonal'
              ? ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight)
              : ctx.createLinearGradient(0, 0, 0, canvasHeight)
        gradient.addColorStop(0, frameColour)
        gradient.addColorStop(1, secondColour)
        return gradient
      }

      if (mode === 'padding') {
        // The mat fills the whole padded canvas.
        ctx.fillStyle = style === 'gradient' ? makeGradient() : frameColour
        ctx.fillRect(0, 0, canvasWidth, canvasHeight)

        // The background shows through the rounded corners of the picture.
        ctx.fillStyle = background
        traceRoundRect(ctx, width, width, imageWidth, imageHeight, radius)
        ctx.fill()

        ctx.save()
        traceRoundRect(ctx, width, width, imageWidth, imageHeight, radius)
        ctx.clip()
        ctx.drawImage(source, width, width)
        ctx.restore()
        return
      }

      // Border mode draws the frame over the edges of the picture.
      ctx.fillStyle = background
      ctx.fillRect(0, 0, canvasWidth, canvasHeight)

      ctx.save()
      traceRoundRect(ctx, 0, 0, imageWidth, imageHeight, radius)
      ctx.clip()
      ctx.drawImage(source, 0, 0)
      ctx.restore()

      if (width > 0) {
        ctx.save()
        ctx.lineWidth = width
        ctx.strokeStyle = style === 'gradient' ? makeGradient() : frameColour
        traceRoundRect(
          ctx,
          width / 2,
          width / 2,
          imageWidth - width,
          imageHeight - width,
          Math.max(0, radius - width / 2),
        )
        ctx.stroke()
        ctx.restore()
      }
    },
    [mode, style, width, radius, frameColour, secondColour, direction, background],
    (source) => ({
      width:
        mode === 'padding'
          ? source.naturalWidth + width * 2
          : source.naturalWidth,
      height:
        mode === 'padding'
          ? source.naturalHeight + width * 2
          : source.naturalHeight,
    }),
  )

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Framed image"
      inputAccent="yellow"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Frame type"
            value={mode}
            onChange={(value) => setMode(value as FrameMode)}
            options={[
              { value: 'padding', label: 'Padding mat — grows the picture' },
              { value: 'border', label: 'Border — drawn over the picture' },
            ]}
          />
          <SelectField
            label="Frame style"
            value={style}
            onChange={(value) => setStyle(value as FrameStyle)}
            options={[
              { value: 'solid', label: 'Solid colour' },
              { value: 'gradient', label: 'Gradient' },
            ]}
          />
          <SliderField
            label={mode === 'padding' ? 'Padding' : 'Border width'}
            value={width}
            onChange={setWidth}
            min={0}
            max={120}
            step={1}
            format={(value) => `${value}px`}
          />
          <SliderField
            label="Corner radius"
            value={radius}
            onChange={setRadius}
            min={0}
            max={200}
            step={1}
            format={(value) => `${value}px`}
          />
          <ColorField label="Frame colour" value={frameColour} onChange={setFrameColour} />
          {style === 'gradient' && (
            <>
              <ColorField label="Gradient end" value={secondColour} onChange={setSecondColour} />
              <SelectField
                label="Gradient direction"
                value={direction}
                onChange={(value) => setDirection(value as GradientDirection)}
                options={[
                  { value: 'vertical', label: 'Top to bottom' },
                  { value: 'horizontal', label: 'Left to right' },
                  { value: 'diagonal', label: 'Diagonal' },
                ]}
              />
            </>
          )}
          <ColorField
            label="Background colour"
            value={background}
            onChange={setBackground}
            hint="Sits behind the picture, so it shows in the rounded corners."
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
            label="Drop an image to frame"
            hint="The frame is drawn on a canvas in this tab"
          >
            {img ? (
              <img
                src={img.src}
                alt="The image you are about to frame"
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
                label="Framed"
                value={`${mode === 'padding' ? img.naturalWidth + width * 2 : img.naturalWidth} × ${
                  mode === 'padding' ? img.naturalHeight + width * 2 : img.naturalHeight
                }`}
                tone="blue"
              />
              <StatBox label="Frame" value={`${width}px ${style}`} tone="yellow" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Preview of the picture with a frame around it"
              caption="Framed preview"
            />
          )}
          <DownloadBlobButton
            blob={blob}
            filename={file ? withExtension(file.name, OUTPUT_EXTENSIONS[format]) : 'framed.png'}
            label="Download framed image"
          />
        </>
      }
    />
  )
}
