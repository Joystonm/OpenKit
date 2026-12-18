import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage, withExtension } from '@/utils/download'
import {
  createCanvas,
  drawImageFitted,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
} from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'
import { POSTER_FONTS, drawPosterText, measurePosterText } from './lib/meme-text'
import type { OutputType } from './lib/canvas'

/**
 * Meme Generator — puts bold captions over a picture.
 *
 * The picture and the text are drawn on a canvas in this tab and saved as a
 * PNG or JPEG. Nothing is uploaded, and no watermark is added.
 */

type LayoutId = 'classic' | 'two-panel' | 'side-by-side' | 'caption-card'

interface PanelBox {
  /** Position and size as a fraction of the canvas. */
  x: number
  y: number
  w: number
  h: number
}

interface LayoutSpec {
  name: string
  /** The canvas size, or 0 to use the size of the first picture. */
  width: number
  height: number
  panels: PanelBox[]
  /** How the captions are arranged. */
  captions: 'top-bottom' | 'per-panel' | 'none'
  hint: string
}

const LAYOUTS: Record<LayoutId, LayoutSpec> = {
  classic: {
    name: 'Classic — one picture, text above and below',
    width: 0,
    height: 0,
    panels: [{ x: 0, y: 0, w: 1, h: 1 }],
    captions: 'top-bottom',
    hint: 'The classic format: one picture with a line at the top and a line at the bottom.',
  },
  'two-panel': {
    name: 'Two panels — stacked',
    width: 900,
    height: 1200,
    panels: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 },
    ],
    captions: 'per-panel',
    hint: 'Two pictures one above the other, each with its own caption.',
  },
  'side-by-side': {
    name: 'Two panels — side by side',
    width: 1400,
    height: 700,
    panels: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
    captions: 'per-panel',
    hint: 'Two pictures next to each other, each with its own caption.',
  },
  'caption-card': {
    name: 'Caption card — words only',
    width: 1200,
    height: 675,
    panels: [],
    captions: 'top-bottom',
    hint: 'No picture at all — just big words on a coloured card.',
  },
}

const LAYOUT_OPTIONS: Array<{ value: LayoutId; label: string }> = (
  Object.keys(LAYOUTS) as LayoutId[]
).map((id) => ({ value: id, label: LAYOUTS[id].name }))

/** Load a list of picture files into images. */
function useImages(files: File[]) {
  const [images, setImages] = useState<(HTMLImageElement | null)[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []

    const load = async () => {
      const loaded: (HTMLImageElement | null)[] = []
      for (const file of files) {
        const url = URL.createObjectURL(file)
        urls.push(url)
        try {
          loaded.push(await loadImage(url))
        } catch {
          loaded.push(null)
          if (!cancelled) {
            setError(`“${file.name}” could not be decoded as an image.`)
          }
        }
      }
      if (!cancelled) setImages(loaded)
    }

    void load()
    return () => {
      cancelled = true
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [files])

  return { images, error }
}

export default function MemeGeneratorTool(_props: ToolComponentProps) {
  const [layout, setLayout] = useState<LayoutId>('classic')
  const [files, setFiles] = useState<File[]>([])
  const [topText, setTopText] = useState('')
  const [bottomText, setBottomText] = useState('')
  const [panelCaptions, setPanelCaptions] = useState<string[]>(['', ''])
  const [fontFamily, setFontFamily] = useState(POSTER_FONTS[0].value)
  const [textSize, setTextSize] = useState(14)
  const [textColour, setTextColour] = useState('#FFFFFF')
  const [outlineColour, setOutlineColour] = useState('#000000')
  const [outlineWidth, setOutlineWidth] = useState(4)
  const [uppercase, setUppercase] = useState(true)
  const [background, setBackground] = useState('#FFE45C')
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(92)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { images, error: imageError } = useImages(files)
  const previewUrl = useBlobUrl(blob)
  const spec = LAYOUTS[layout]

  const canvasSize = useMemo(() => {
    if (spec.width > 0) return { width: spec.width, height: spec.height }
    const first = images[0]
    if (!first) return { width: 800, height: 600 }
    const width = Math.min(1600, first.naturalWidth)
    const ratio = first.naturalHeight / first.naturalWidth
    return { width, height: Math.round(width * ratio) }
  }, [images, spec])

  // Rebuild the meme whenever anything about it changes.
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (layout === 'caption-card' && !topText.trim() && !bottomText.trim()) {
        setBlob(null)
        return
      }
      if (layout !== 'caption-card' && images.filter(Boolean).length === 0) {
        setBlob(null)
        return
      }

      try {
        const canvas = createCanvas(canvasSize.width, canvasSize.height)
        const ctx = getContext(canvas)

        ctx.fillStyle = background
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        spec.panels.forEach((panel, index) => {
          const x = panel.x * canvas.width
          const y = panel.y * canvas.height
          const width = panel.w * canvas.width
          const height = panel.h * canvas.height
          const image = images[index]
          if (image) {
            drawImageFitted(ctx, image, x, y, width, height, 'cover')
          }
        })

        const margin = Math.round(Math.min(canvas.width, canvas.height) * 0.04)
        const maxWidth = canvas.width - margin * 2
        const maxFontSize = Math.round((canvas.height * textSize) / 100)

        if (spec.captions === 'top-bottom') {
          if (topText.trim()) {
            drawPosterText(ctx, {
              text: topText,
              x: margin,
              y: margin,
              maxWidth,
              maxFontSize,
              fontFamily,
              fill: textColour,
              stroke: outlineColour,
              lineWidth: outlineWidth,
              uppercase,
              align: 'center',
              shadow: true,
            })
          }
          if (bottomText.trim()) {
            // Measure first so a caption that wraps to three lines still sits
            // inside the picture.
            const block = measurePosterText(ctx, {
              text: bottomText,
              x: margin,
              y: 0,
              maxWidth,
              maxFontSize,
              fontFamily,
              fill: textColour,
              stroke: outlineColour,
              lineWidth: outlineWidth,
              uppercase,
              align: 'center',
            })
            drawPosterText(ctx, {
              text: bottomText,
              x: margin,
              y: canvas.height - margin - block.height,
              maxWidth,
              maxFontSize,
              fontFamily,
              fill: textColour,
              stroke: outlineColour,
              lineWidth: outlineWidth,
              uppercase,
              align: 'center',
              shadow: true,
            })
          }
        } else if (spec.captions === 'per-panel') {
          spec.panels.forEach((panel, index) => {
            const caption = (panelCaptions[index] ?? '').trim()
            if (!caption) return
            const panelHeight = panel.h * canvas.height
            const size = Math.round(panelHeight * 0.14)
            const panelMaxWidth = panel.w * canvas.width - margin
            const block = measurePosterText(ctx, {
              text: caption,
              x: 0,
              y: 0,
              maxWidth: panelMaxWidth,
              maxFontSize: size,
              fontFamily,
              fill: textColour,
              stroke: outlineColour,
              lineWidth: outlineWidth,
              uppercase,
              align: 'center',
            })
            drawPosterText(ctx, {
              text: caption,
              x: panel.x * canvas.width + margin * 0.5,
              y: panel.y * canvas.height + panelHeight - block.height - margin * 0.5,
              maxWidth: panelMaxWidth,
              maxFontSize: size,
              fontFamily,
              fill: textColour,
              stroke: outlineColour,
              lineWidth: outlineWidth,
              uppercase,
              align: 'center',
              shadow: true,
            })
          })
        }

        const result = await encodeCanvas(
          canvas,
          OUTPUT_TYPES[format],
          format === 'png' ? undefined : quality / 100,
        )
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The meme could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    background,
    bottomText,
    canvasSize,
    fontFamily,
    format,
    images,
    layout,
    outlineColour,
    outlineWidth,
    panelCaptions,
    quality,
    spec,
    textColour,
    textSize,
    topText,
    uppercase,
  ])

  const addFiles = useCallback(
    (incoming: File[]) => {
      setFiles((current) => {
        const needed = spec.panels.length
        if (needed === 0) return current
        const next = [...current]
        for (const file of incoming) {
          if (next.length >= needed) break
          next.push(file)
        }
        return next
      })
    },
    [spec.panels.length],
  )

  const setCaption = useCallback((index: number, value: string) => {
    setPanelCaptions((current) => {
      const next = [...current]
      next[index] = value
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setFiles([])
    setTopText('')
    setBottomText('')
    setPanelCaptions(['', ''])
    setBlob(null)
    setError(null)
  }, [])

  const needsPicture = layout !== 'caption-card'

  return (
    <ToolShell
      inputTitle="Your meme"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <SelectField
            label="Layout"
            value={layout}
            onChange={(value) => {
              setLayout(value as LayoutId)
              setFiles([])
            }}
            options={LAYOUT_OPTIONS}
            hint={spec.hint}
          />

          {spec.captions === 'top-bottom' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="meme-top">
                  Top text
                </label>
                <input
                  id="meme-top"
                  className="input"
                  value={topText}
                  onChange={(event) => setTopText(event.target.value)}
                  placeholder="WHEN THE CODE WORKS"
                />
              </div>
              <div>
                <label className="label" htmlFor="meme-bottom">
                  Bottom text
                </label>
                <input
                  id="meme-bottom"
                  className="input"
                  value={bottomText}
                  onChange={(event) => setBottomText(event.target.value)}
                  placeholder="BUT YOU CAN'T PUSH IT"
                />
              </div>
            </div>
          )}

          {spec.captions === 'per-panel' &&
            spec.panels.map((_panel, index) => (
              <div key={index}>
                <label className="label" htmlFor={`meme-caption-${index}`}>
                  Caption for panel {index + 1}
                </label>
                <input
                  id={`meme-caption-${index}`}
                  className="input"
                  value={panelCaptions[index] ?? ''}
                  onChange={(event) => setCaption(index, event.target.value)}
                  placeholder="PANEL TEXT"
                />
              </div>
            ))}

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
            <SliderField
              label="Text size"
              value={textSize}
              onChange={setTextSize}
              min={6}
              max={30}
              step={1}
              format={(value) => `${value}% of height`}
            />
            <ColorField label="Text colour" value={textColour} onChange={setTextColour} />
            <ColorField label="Outline colour" value={outlineColour} onChange={setOutlineColour} />
            <SliderField
              label="Outline width"
              value={outlineWidth}
              onChange={setOutlineWidth}
              min={0}
              max={16}
              step={1}
              format={(value) => `${value}px`}
            />
            <ColorField
              label="Background"
              value={background}
              onChange={setBackground}
              hint="Used behind a caption card and behind empty panels."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Output format"
              value={format}
              onChange={(value) => setFormat(value as OutputType)}
              options={[
                { value: 'png', label: 'PNG — lossless' },
                { value: 'jpeg', label: 'JPEG — smaller' },
                { value: 'webp', label: 'WebP — smallest' },
              ]}
            />
            {format !== 'png' && (
              <SliderField
                label="Quality"
                value={quality}
                onChange={setQuality}
                min={10}
                max={100}
                step={1}
                format={(value) => `${value}%`}
              />
            )}
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(event) => setUppercase(event.target.checked)}
            />
            Force the text into capitals
          </label>
        </div>
      }
      input={
        <>
          {needsPicture ? (
            <>
              <FileDrop
                onFiles={addFiles}
                accept="image/*"
                multiple={spec.panels.length > 1}
                label={
                  spec.panels.length > 1
                    ? 'Drop the pictures here'
                    : 'Drop the picture for the meme here'
                }
                hint={
                  spec.panels.length > 1
                    ? `Two pictures are needed — one per panel`
                    : 'Everything is drawn on a canvas in this tab'
                }
              />
              {files.length > 0 && (
                <ul className="flex flex-col gap-1 text-xs">
                  {files.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="truncate font-mono">
                      {index + 1}. {file.name}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="hint">This layout needs no picture — just type the words.</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <ResetButton onReset={reset} />
          </div>
          {imageError && <ErrorState message={imageError} />}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Size" value={`${canvasSize.width} × ${canvasSize.height} px`} tone="yellow" />
            <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="blue" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Meme preview" caption="Meme preview" />
          ) : (
            <p className="text-sm text-ink-400">
              {needsPicture
                ? 'Add a picture and some words to see the meme.'
                : 'Type a line of words to make the card.'}
            </p>
          )}

          <DownloadBlobButton
            blob={blob}
            filename={withExtension(files[0]?.name ?? 'meme', OUTPUT_EXTENSIONS[format])}
            label="Download the meme"
          />

          <p className="hint">
            The picture and the words are drawn together in your browser and saved as a normal image
            file. There is no watermark and nothing is uploaded.
          </p>
        </>
      }
    />
  )
}
