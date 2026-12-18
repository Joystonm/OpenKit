import { useEffect, useRef, useState } from 'react'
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
  useImageFile,
} from '@/tools/images/lib/workspace'
import { BLEND_MODES, BLEND_MODE_NOTES } from './lib'
import type { BlendMode } from './lib'
import { FormatFields, useCanvasPipeline, useOutputFormat } from './workspace'

type OverlayMode = 'image' | 'colour'

const THUMB_WIDTH = 220
const THUMB_HEIGHT = 165

/** Draw the base picture and blend the overlay on top of it. */
function drawBlend(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  baseImg: HTMLImageElement,
  overlayImg: HTMLImageElement | null,
  overlayMode: OverlayMode,
  colour: string,
  opacity: number,
  mode: BlendMode,
): void {
  const width = canvas.width
  const height = canvas.height

  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.drawImage(baseImg, 0, 0, width, height)

  ctx.globalCompositeOperation = mode
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity / 100))
  if (overlayMode === 'colour') {
    ctx.fillStyle = colour
    ctx.fillRect(0, 0, width, height)
  } else if (overlayImg) {
    ctx.drawImage(overlayImg, 0, 0, width, height)
  }

  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** One labelled tile of the blend mode grid. */
function BlendTile({
  mode,
  baseImg,
  overlayImg,
  overlayMode,
  colour,
  opacity,
  selected,
  onSelect,
}: {
  mode: BlendMode
  baseImg: HTMLImageElement | null
  overlayImg: HTMLImageElement | null
  overlayMode: OverlayMode
  colour: string
  opacity: number
  selected: boolean
  onSelect: (mode: BlendMode) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx || !baseImg) return
    ctx.clearRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT)
    drawBlend(ctx, canvas, baseImg, overlayImg, overlayMode, colour, opacity, mode)
  }, [mode, baseImg, overlayImg, overlayMode, colour, opacity])

  return (
    <button
      type="button"
      onClick={() => onSelect(mode)}
      aria-pressed={selected}
      aria-label={`${mode} blend`}
      className={`flex flex-col gap-1 border-2 border-ink p-1 text-left ${
        selected ? 'bg-accent-yellow shadow-brutal-sm' : 'bg-card'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={THUMB_WIDTH}
        height={THUMB_HEIGHT}
        aria-hidden="true"
        className="h-auto w-full border-2 border-ink bg-card"
      />
      <span className="font-display text-[11px] font-bold uppercase tracking-wide">
        {mode}
      </span>
    </button>
  )
}

/** Blend two pictures with every Canvas blend mode. */
export default function BlendModeExplorerTool(_props: ToolComponentProps) {
  const base = useImageFile()
  const overlay = useImageFile()
  const { format, setFormat, quality, setQuality } = useOutputFormat('png')

  const [overlayMode, setOverlayMode] = useState<OverlayMode>('image')
  const [colour, setColour] = useState('#78A9FF')
  const [opacity, setOpacity] = useState(100)
  const [selected, setSelected] = useState<BlendMode>('multiply')

  const { blob, previewUrl, error } = useCanvasPipeline({
    img: base.img,
    format,
    quality,
    deps: [overlay.img, overlayMode, colour, opacity, selected],
    render: (ctx, canvas, source) => {
      drawBlend(ctx, canvas, source, overlay.img, overlayMode, colour, opacity, selected)
    },
  })

  return (
    <ToolShell
      inputTitle="Two pictures"
      outputTitle="Blend results"
      inputAccent="coral"
      outputAccent="blue"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="What is blended on top"
            value={overlayMode}
            onChange={(value) => setOverlayMode(value as OverlayMode)}
            options={[
              { value: 'image', label: 'A second picture' },
              { value: 'colour', label: 'A flat colour' },
            ]}
          />
          {overlayMode === 'colour' ? (
            <ColorField label="Blend colour" value={colour} onChange={setColour} />
          ) : (
            <div />
          )}
          <SliderField
            label="Overlay opacity"
            value={opacity}
            onChange={setOpacity}
            min={0}
            max={100}
            step={1}
            format={(value) => `${value}%`}
          />
          <SelectField
            label="Blend mode"
            value={selected}
            onChange={(value) => setSelected(value as BlendMode)}
            options={BLEND_MODES.map((mode) => ({ value: mode, label: mode }))}
            hint={BLEND_MODE_NOTES[selected]}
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
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">
              Base picture
            </h3>
            <FileDrop
              onFiles={(files) => void base.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the base picture"
              hint="This is the layer the blend is applied to"
            >
              {base.img ? (
                <img
                  src={base.url ?? ''}
                  alt="The base picture the blend is applied to"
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
              Overlay
            </h3>
            <FileDrop
              onFiles={(files) => void overlay.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the overlay picture"
              hint="This is the layer that is blended on top"
            >
              {overlay.img ? (
                <img
                  src={overlay.url ?? ''}
                  alt="The overlay picture that is blended on top"
                  className="max-h-[200px] max-w-full border-2 border-ink object-contain"
                />
              ) : undefined}
            </FileDrop>
            {overlay.file && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{overlay.file.name}</span>
                <ResetButton onReset={overlay.reset} label="Clear" />
              </div>
            )}
            {overlay.error && <ErrorState message={overlay.error} onRetry={overlay.reset} />}
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {base.img && (
            <StatRow>
              <StatBox label="Base" value={`${base.img.naturalWidth} × ${base.img.naturalHeight}`} />
              <StatBox label="Mode" value={selected} tone="blue" />
              <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="yellow" />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl ? (
            <ImagePreview
              src={previewUrl}
              alt={`Preview of the base picture blended with the ${selected} blend mode`}
              caption={`${selected} — ${BLEND_MODE_NOTES[selected]}`}
            />
          ) : (
            <p className="hint">Drop a base picture to see the blend modes.</p>
          )}

          <section aria-live="polite" className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">
              Every blend mode
            </h3>
            {base.img ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BLEND_MODES.map((mode) => (
                  <BlendTile
                    key={mode}
                    mode={mode}
                    baseImg={base.img}
                    overlayImg={overlay.img}
                    overlayMode={overlayMode}
                    colour={colour}
                    opacity={opacity}
                    selected={selected === mode}
                    onSelect={setSelected}
                  />
                ))}
              </div>
            ) : (
              <p className="hint">Drop a base picture to fill the grid.</p>
            )}
          </section>

          <DownloadBlobButton
            blob={blob}
            filename={base.file ? withExtension(base.file.name, OUTPUT_EXTENSIONS[format]) : 'blend.png'}
            label="Download blended image"
          />
        </>
      }
    />
  )
}
