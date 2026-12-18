import { useEffect, useMemo, useRef, useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  DICHROMACY_LABELS,
  colourDistance,
  contrastRatio,
  parseHexColor,
  rgbToHex,
  simulateDichromacy,
  simulatePixelBuffer,
  type Dichromacy,
  type Rgb,
} from './lib'
import { LiveRegion, SegmentedControl, Swatch, TextField } from './shared'

const DEFAULT_PALETTE = ['#171717', '#F7F5EF', '#FFE45C', '#78A9FF', '#FF8066', '#9FE3BE']

interface ProcessedImage {
  originalUrl: string
  simulatedUrl: string
  blob: Blob
  width: number
  height: number
  name: string
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('That file could not be decoded as an image.'))
    image.src = url
  })
}

/** Run a whole image through the deficiency simulation on a canvas. */
async function simulateImage(
  file: File,
  mode: Dichromacy,
): Promise<ProcessedImage> {
  const originalUrl = URL.createObjectURL(file)
  try {
    const element = await loadImageElement(originalUrl)
    const canvas = document.createElement('canvas')
    canvas.width = element.naturalWidth || element.width
    canvas.height = element.naturalHeight || element.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser did not provide a 2D canvas context.')
    context.drawImage(element, 0, 0)
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
    imageData.data.set(simulatePixelBuffer(imageData.data, mode))
    context.putImageData(imageData, 0, 0)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!blob) throw new Error('The simulated image could not be encoded.')

    return {
      originalUrl,
      simulatedUrl: URL.createObjectURL(blob),
      blob,
      width: canvas.width,
      height: canvas.height,
      name: file.name.replace(/\.[^.]+$/, '') || 'image',
    }
  } catch (cause) {
    URL.revokeObjectURL(originalUrl)
    throw cause
  }
}

/**
 * Colour blindness simulator.
 *
 * Colours are taken to LMS cone responses and projected through the
 * physiological matrices for protanopia, deuteranopia and tritanopia. The
 * same transform runs over the pixels of an uploaded image, entirely in the
 * browser.
 */
export default function ColorBlindSimulator({ tool }: ToolComponentProps) {
  const [palette, setPalette] = useState(DEFAULT_PALETTE.join('\n'))
  const [mode, setMode] = useState<Dichromacy>('protanopia')
  const [background, setBackground] = useState('#FFFFFF')
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState<ProcessedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const simulatedUrlRef = useRef<string | null>(null)

  // Re-simulate the uploaded image whenever the deficiency changes.
  useEffect(() => {
    if (!file) {
      setImage(null)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const processed = await simulateImage(file, mode)
        if (cancelled) {
          URL.revokeObjectURL(processed.simulatedUrl)
          return
        }
        if (simulatedUrlRef.current) URL.revokeObjectURL(simulatedUrlRef.current)
        simulatedUrlRef.current = processed.simulatedUrl
        setImage(processed)
        setError(null)
      } catch (cause) {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'That image could not be processed.')
        setImage(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [file, mode])

  useEffect(
    () => () => {
      if (simulatedUrlRef.current) URL.revokeObjectURL(simulatedUrlRef.current)
    },
    [],
  )

  const colours = useMemo(() => {
    return palette
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => ({ input: line, rgb: parseHexColor(line) }))
  }, [palette])

  const validColours = colours.filter(
    (entry): entry is { input: string; rgb: Rgb } => entry.rgb !== null,
  )

  const backgroundRgb = parseHexColor(background)

  const rows = useMemo(() => {
    return validColours.map((entry) => {
      const simulated = simulateDichromacy(entry.rgb, mode)
      return {
        originalHex: rgbToHex(entry.rgb),
        simulatedHex: rgbToHex(simulated),
        shift: colourDistance(entry.rgb, simulated),
        originalContrast: backgroundRgb ? contrastRatio(entry.rgb, backgroundRgb) : null,
        simulatedContrast: backgroundRgb ? contrastRatio(simulated, backgroundRgb) : null,
      }
    })
  }, [validColours, mode, backgroundRgb])

  const invalidCount = colours.length - validColours.length
  const modeLabel = DICHROMACY_LABELS[mode].split(' (')[0]

  return (
    <ToolShell
      inputTitle="Colours"
      outputTitle={`${tool.name} result`}
      inputAccent="coral"
      outputAccent="blue"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl
            id="cvd-mode"
            label="Colour vision deficiency"
            value={mode}
            options={[
              { value: 'protanopia', label: 'Protanopia' },
              { value: 'deuteranopia', label: 'Deuteranopia' },
              { value: 'tritanopia', label: 'Tritanopia' },
            ]}
            onChange={(value) => setMode(value as Dichromacy)}
          />
          <TextField
            id="cvd-background"
            label="Background"
            value={background}
            onChange={setBackground}
            mono
            widthClass="w-28"
            hint="Used for the contrast checks."
          />
          <Button
            variant="secondary"
            onClick={() => {
              setPalette(DEFAULT_PALETTE.join('\n'))
              setBackground('#FFFFFF')
              setMode('protanopia')
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <ToolTextArea
            id="cvd-palette"
            label="Palette (one hex colour per line)"
            value={palette}
            onChange={setPalette}
            rows={7}
            hint="Every colour is converted to LMS and projected through the deficiency matrix."
          />
          <FileDrop
            accept="image/*"
            onFiles={(files) => setFile(files[0] ?? null)}
            label="Drop an image to simulate"
            hint="The pixels are transformed locally — nothing is uploaded."
          />
        </div>
      }
      output={
        <LiveRegion>
          {error && <ErrorState title="Image not processed" message={error} />}
          <StatRow>
            <StatBox label="Mode" value={modeLabel} tone="coral" />
            <StatBox label="Colours" value={validColours.length} tone="blue" />
            <StatBox
              label="Unreadable"
              value={invalidCount}
              tone="yellow"
              hint={invalidCount > 0 ? 'Those lines were skipped' : 'All lines parsed'}
            />
          </StatRow>

          <div className="flex flex-col gap-3">
            {rows.map((row) => (
              <div
                key={row.originalHex}
                className="flex flex-wrap items-stretch gap-2 border-2 border-ink bg-card p-2"
              >
                <Swatch
                  hex={row.originalHex}
                  label="Original"
                  caption={
                    row.originalContrast !== null
                      ? `${row.originalContrast}:1 on background`
                      : undefined
                  }
                  className="min-w-[120px] flex-1"
                />
                <Swatch
                  hex={row.simulatedHex}
                  label={`${modeLabel} view`}
                  caption={
                    row.simulatedContrast !== null
                      ? `${row.simulatedContrast}:1 on background`
                      : undefined
                  }
                  className="min-w-[120px] flex-1"
                />
                <div className="flex min-w-[120px] flex-1 flex-col justify-center gap-1">
                  <span className="font-mono text-xs text-ink">
                    Δ {row.shift} RGB units
                  </span>
                  {row.originalContrast !== null && row.simulatedContrast !== null && (
                    <span className="text-xs text-ink-600">
                      Contrast {row.originalContrast}:1 → {row.simulatedContrast}:1
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {image && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  onClick={() => downloadBlob(image.blob, `${image.name}-${mode}.png`)}
                >
                  Download simulated PNG
                </Button>
                <span className="hint">
                  {image.width} × {image.height}px
                </span>
              </div>
              <div className="flex flex-wrap gap-3">
                <figure className="flex min-w-0 flex-col gap-1">
                  <img
                    src={image.originalUrl}
                    alt="Original uploaded image"
                    className="max-h-[320px] max-w-full border-2 border-ink"
                  />
                  <figcaption className="text-xs text-ink-600">Original</figcaption>
                </figure>
                <figure className="flex min-w-0 flex-col gap-1">
                  <img
                    src={image.simulatedUrl}
                    alt={`Image with ${mode} simulated`}
                    className="max-h-[320px] max-w-full border-2 border-ink"
                  />
                  <figcaption className="text-xs text-ink-600">
                    {DICHROMACY_LABELS[mode]}
                  </figcaption>
                </figure>
              </div>
            </div>
          )}
        </LiveRegion>
      }
    />
  )
}
