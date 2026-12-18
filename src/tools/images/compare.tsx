import { useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { createCanvas, drawImageFitted, getContext } from './lib/canvas'
import {
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SliderField,
  useBlobUrl,
  useImageFile,
} from './lib/workspace'

type CompareMode = 'slider' | 'side-by-side' | 'difference'

/** Read the pixels of an image at a given size. */
function imageDataOf(
  img: HTMLImageElement,
  width: number,
  height: number,
): ImageData {
  const canvas = createCanvas(width, height)
  const ctx = getContext(canvas)
  ctx.drawImage(img, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

/** Compare two images side by side, with a slider, or as a difference map. */
export default function ImageComparison(_props: ToolComponentProps) {
  const first = useImageFile()
  const second = useImageFile()

  const [mode, setMode] = useState<CompareMode>('slider')
  const [split, setSplit] = useState(50)
  const [gap, setGap] = useState(0)
  const [boost, setBoost] = useState(1)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false
    const a = first.img
    const b = second.img
    if (!a || !b) {
      setBlob(null)
      return
    }

    const run = async () => {
      try {
        let canvas: HTMLCanvasElement

        if (mode === 'side-by-side') {
          const height = Math.max(a.naturalHeight, b.naturalHeight)
          // Scale each picture to the shared height so they line up.
          const widthA = Math.round((a.naturalWidth * height) / Math.max(1, a.naturalHeight))
          const widthB = Math.round((b.naturalWidth * height) / Math.max(1, b.naturalHeight))
          canvas = createCanvas(widthA + widthB + gap, height)
          const ctx = getContext(canvas)
          ctx.drawImage(a, 0, 0, widthA, height)
          ctx.drawImage(b, widthA + gap, 0, widthB, height)
        } else if (mode === 'slider') {
          const width = Math.max(a.naturalWidth, b.naturalWidth)
          const height = Math.max(a.naturalHeight, b.naturalHeight)
          canvas = createCanvas(width, height)
          const ctx = getContext(canvas)
          const cut = Math.round(width * (split / 100))
          // Both pictures are fitted into the same box so they line up even
          // when they are not the same size.
          drawImageFitted(ctx, a, 0, 0, width, height, 'contain')
          ctx.save()
          ctx.beginPath()
          ctx.rect(cut, 0, width - cut, height)
          ctx.clip()
          drawImageFitted(ctx, b, 0, 0, width, height, 'contain')
          ctx.restore()
          // A guide line marks the split.
          ctx.strokeStyle = '#FFE45C'
          ctx.lineWidth = Math.max(2, Math.round(width / 400))
          ctx.beginPath()
          ctx.moveTo(cut, 0)
          ctx.lineTo(cut, height)
          ctx.stroke()
        } else {
          const width = Math.min(a.naturalWidth, b.naturalWidth)
          const height = Math.min(a.naturalHeight, b.naturalHeight)
          if (
            a.naturalWidth !== b.naturalWidth ||
            a.naturalHeight !== b.naturalHeight
          ) {
            throw new Error(
              'The difference view needs two pictures with exactly the same size. This one is ' +
                `${a.naturalWidth} × ${a.naturalHeight} and the other is ${b.naturalWidth} × ${b.naturalHeight}.`,
            )
          }
          canvas = createCanvas(width, height)
          const ctx = getContext(canvas)
          const dataA = imageDataOf(a, width, height)
          const dataB = imageDataOf(b, width, height)

          const output = ctx.createImageData(width, height)
          for (let i = 0; i < output.data.length; i += 4) {
            output.data[i] = Math.min(255, Math.abs(dataA.data[i] - dataB.data[i]) * boost)
            output.data[i + 1] = Math.min(
              255,
              Math.abs(dataA.data[i + 1] - dataB.data[i + 1]) * boost,
            )
            output.data[i + 2] = Math.min(
              255,
              Math.abs(dataA.data[i + 2] - dataB.data[i + 2]) * boost,
            )
            output.data[i + 3] = 255
          }
          ctx.putImageData(output, 0, 0)
        }

        const result = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b2) => resolve(b2), 'image/png'),
        )
        if (!result) throw new Error('The comparison could not be rendered.')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The images could not be compared.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [first.img, second.img, mode, split, gap, boost])

  const modeButton = (value: CompareMode, label: string) => (
    <button
      key={value}
      type="button"
      className={`btn btn-sm ${mode === value ? 'btn-primary' : 'btn-default'}`}
      aria-pressed={mode === value}
      onClick={() => setMode(value)}
    >
      {label}
    </button>
  )

  return (
    <ToolShell
      inputTitle="Two images"
      outputTitle="Comparison"
      inputAccent="coral"
      outputAccent="blue"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="flex flex-wrap gap-2">
            {modeButton('slider', 'Slider')}
            {modeButton('side-by-side', 'Side by side')}
            {modeButton('difference', 'Difference')}
          </div>
          {mode === 'slider' && (
            <SliderField
              label="Split position"
              value={split}
              onChange={setSplit}
              min={0}
              max={100}
              step={1}
              format={(value) => `${value}%`}
              hint="Everything left of the line comes from the first picture, the rest from the second."
            />
          )}
          {mode === 'side-by-side' && (
            <SliderField
              label="Gap between pictures"
              value={gap}
              onChange={setGap}
              min={0}
              max={100}
              step={1}
              format={(value) => `${value}px`}
            />
          )}
          {mode === 'difference' && (
            <SliderField
              label="Difference boost"
              value={boost}
              onChange={setBoost}
              min={1}
              max={10}
              step={1}
              format={(value) => `${value}×`}
              hint="Small differences are hard to see, so the differences are multiplied before they are drawn."
            />
          )}
        </div>
      }
      input={
        <>
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">First picture</h3>
            <FileDrop
              onFiles={(files) => void first.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the first image"
              hint="For example the original"
            >
              {first.img ? (
                <img
                  src={first.url ?? ''}
                  alt="First picture"
                  className="max-h-[220px] max-w-full border-2 border-ink object-contain"
                />
              ) : undefined}
            </FileDrop>
            {first.file && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{first.file.name}</span>
                <ResetButton onReset={first.reset} label="Clear" />
              </div>
            )}
            {first.error && <ErrorState message={first.error} onRetry={first.reset} />}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider">Second picture</h3>
            <FileDrop
              onFiles={(files) => void second.setFile(files[0] ?? null)}
              accept="image/*"
              label="Drop the second image"
              hint="For example the edited version"
            >
              {second.img ? (
                <img
                  src={second.url ?? ''}
                  alt="Second picture"
                  className="max-h-[220px] max-w-full border-2 border-ink object-contain"
                />
              ) : undefined}
            </FileDrop>
            {second.file && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{second.file.name}</span>
                <ResetButton onReset={second.reset} label="Clear" />
              </div>
            )}
            {second.error && <ErrorState message={second.error} onRetry={second.reset} />}
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {first.img && second.img && (
            <StatRow>
              <StatBox
                label="First"
                value={`${first.img.naturalWidth} × ${first.img.naturalHeight}`}
              />
              <StatBox
                label="Second"
                value={`${second.img.naturalWidth} × ${second.img.naturalHeight}`}
                tone="coral"
              />
              <StatBox
                label="Result"
                value={`${blob ? 'ready' : '…'}`}
                tone="blue"
              />
              <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            </StatRow>
          )}
          {previewUrl && (
            <ImagePreview
              src={previewUrl}
              alt="Image comparison"
              caption={
                mode === 'slider'
                  ? `Slider at ${split}%`
                  : mode === 'side-by-side'
                    ? 'First picture on the left, second on the right'
                    : 'Absolute difference between the two pictures'
              }
            />
          )}
          {!first.img || !second.img ? (
            <p className="hint">Drop two pictures on the left to compare them.</p>
          ) : null}
          <DownloadBlobButton
            blob={blob}
            filename="image-comparison.png"
            label="Download comparison"
          />
        </>
      }
    />
  )
}
