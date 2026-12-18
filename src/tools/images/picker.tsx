import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { writeToClipboard } from '@/hooks/useCopy'
import { contentRect, createCanvas, getContext } from './lib/canvas'
import { ResetButton, useImageFile } from './lib/workspace'

interface Picked {
  r: number
  g: number
  b: number
}

function toHex({ r, g, b }: Picked): string {
  const part = (value: number) => value.toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase()
}

function toRgb({ r, g, b }: Picked): string {
  return `rgb(${r}, ${g}, ${b})`
}

function toHsl({ r, g, b }: Picked): string {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  const lightness = (max + min) / 2

  let hue = 0
  let saturation = 0
  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1))
    if (max === rn) hue = 60 * (((gn - bn) / delta) % 6)
    else if (max === gn) hue = 60 * ((bn - rn) / delta + 2)
    else hue = 60 * ((rn - gn) / delta + 4)
  }
  if (hue < 0) hue += 360

  return `hsl(${Math.round(hue)}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%)`
}

/** Pick a colour out of an image by clicking on it. */
export default function ColorPickerFromImage(_props: ToolComponentProps) {
  const { file, img, error: fileError, setFile, reset } = useImageFile()
  const [picked, setPicked] = useState<Picked | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const pixelsRef = useRef<ImageData | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    imageRef.current = img
    pixelsRef.current = null
    setPicked(null)
    if (!img) return

    try {
      const canvas = createCanvas(img.naturalWidth, img.naturalHeight)
      const ctx = getContext(canvas)
      ctx.drawImage(img, 0, 0)
      pixelsRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The browser refused to read the pixels of this image.',
      )
    }
  }, [img])

  const sample = useCallback((event: React.MouseEvent<HTMLImageElement>) => {
    const image = imageRef.current
    const pixels = pixelsRef.current
    if (!image || !pixels) return

    // The preview carries a border, so use the content box for the mapping.
    const box = contentRect(event.currentTarget)
    const scaleX = image.naturalWidth / box.width
    const scaleY = image.naturalHeight / box.height
    const x = Math.floor((event.clientX - box.left) * scaleX)
    const y = Math.floor((event.clientY - box.top) * scaleY)

    if (x < 0 || y < 0 || x >= image.naturalWidth || y >= image.naturalHeight) return

    const offset = (y * image.naturalWidth + x) * 4
    const colour: Picked = {
      r: pixels.data[offset],
      g: pixels.data[offset + 1],
      b: pixels.data[offset + 2],
    }
    setPicked(colour)
    setRecent((current) => {
      const hex = toHex(colour)
      return [hex, ...current.filter((entry) => entry !== hex)].slice(0, 12)
    })
  }, [])

  const hex = picked ? toHex(picked) : ''

  return (
    <ToolShell
      inputTitle="Image"
      outputTitle="Picked colour"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <FileDrop
            onFiles={(files) => void setFile(files[0] ?? null)}
            accept="image/*"
            label="Drop an image to sample"
            hint="Click any pixel in the preview to pick its colour"
          >
            {img ? (
              <img
                src={img.src}
                alt="Image to sample a colour from"
                className="max-h-[420px] max-w-full cursor-crosshair border-2 border-ink object-contain"
                onClick={sample}
              />
            ) : (
              <div>
                <p className="font-display text-base font-bold">Drop an image to sample</p>
                <p className="mt-1 text-xs text-ink-400">
                  Click any pixel in the preview to pick its colour
                </p>
              </div>
            )}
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
          {error && <ErrorState message={error} />}
          {picked && (
            <>
              <div
                className="h-24 w-full border-2 border-ink shadow-brutal"
                style={{ backgroundColor: hex }}
                role="img"
                aria-label={`Picked colour ${hex}`}
              />
              <StatRow>
                <StatBox label="Hex" value={hex} tone="yellow" />
                <StatBox label="RGB" value={toRgb(picked)} tone="blue" />
                <StatBox label="HSL" value={toHsl(picked)} tone="mint" />
              </StatRow>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={hex} label="Copy hex" size="sm" />
                <CopyButton value={toRgb(picked)} label="Copy RGB" size="sm" variant="secondary" />
                <CopyButton value={toHsl(picked)} label="Copy HSL" size="sm" variant="ghost" />
              </div>
            </>
          )}
          {recent.length > 0 && (
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Recent picks
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {recent.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    title={`${entry} — click to copy`}
                    aria-label={`Copy colour ${entry}`}
                    className="h-9 w-9 border-2 border-ink shadow-brutal-sm"
                    style={{ backgroundColor: entry }}
                    onClick={() => {
                      void writeToClipboard(entry)
                    }}
                  />
                ))}
              </div>
            </div>
          )}
          {!picked && (
            <p className="hint">
              Click a pixel in the image on the left. The colour is read straight from the decoded
              pixels, so it matches what you see.
            </p>
          )}
        </>
      }
    />
  )
}
