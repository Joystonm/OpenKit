import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, withExtension } from '@/utils/download'
import {
  createCanvas,
  encodeCanvas,
  getContext,
  OUTPUT_EXTENSIONS,
  OUTPUT_LABELS,
  OUTPUT_TYPES,
} from '../images/lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  NumberField,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from '../images/lib/workspace'
import { POSTER_FONTS, drawPosterText, measurePosterText } from '../images/lib/meme-text'
import {
  itemColours,
  numericValue,
  parseItems,
  planBars,
  planTiles,
} from './lib/infographic'
import type { OutputType } from '../images/lib/canvas'

/**
 * Infographic Maker — turns a handful of numbers into a designed poster.
 *
 * The layout maths lives in `lib/infographic.ts`; this file draws the result
 * on a canvas. Nothing is uploaded and no numbers are invented — every figure
 * on the graphic is one you typed in.
 */

type Layout = 'stats' | 'bars' | 'steps' | 'big'

interface CanvasSize {
  value: string
  label: string
  width: number
  height: number
}

const SIZES: CanvasSize[] = [
  { value: '1080x1080', label: 'Square — 1080 × 1080', width: 1080, height: 1080 },
  { value: '1080x1350', label: 'Portrait — 1080 × 1350', width: 1080, height: 1350 },
  { value: '1200x630', label: 'Wide — 1200 × 630', width: 1200, height: 630 },
  { value: '1080x1920', label: 'Story — 1080 × 1920', width: 1080, height: 1920 },
]

/** The colours used when an item does not name one. */
const PALETTE = ['#FFE45C', '#78A9FF', '#FF8066', '#9FE3BE', '#171717']

export default function InfographicMakerTool(_props: ToolComponentProps) {
  const [size, setSize] = useState('1080x1080')
  const [layout, setLayout] = useState<Layout>('stats')
  const [title, setTitle] = useState('2025 in numbers')
  const [subtitle, setSubtitle] = useState('How the year actually went')
  const [itemsText, setItemsText] = useState(
    [
      'New customers | 1,284 | up 18% on last year',
      'Revenue | £412,000 | up 9% on last year',
      'Support tickets | 2,910 | down 22% on last year',
      'Team size | 14 | three new hires',
    ].join('\n'),
  )
  const [background, setBackground] = useState('#F7F5EF')
  const [ink, setInk] = useState('#171717')
  const [columns, setColumns] = useState(2)
  const [fontFamily, setFontFamily] = useState(POSTER_FONTS[2].value)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(92)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const dimensions = useMemo(() => {
    const found = SIZES.find((entry) => entry.value === size) ?? SIZES[0]
    return { width: found.width, height: found.height }
  }, [size])

  const items = useMemo(() => parseItems(itemsText), [itemsText])
  const colours = useMemo(() => itemColours(items, PALETTE), [items])
  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (items.length === 0) {
        setBlob(null)
        return
      }

      try {
        const canvas = createCanvas(dimensions.width, dimensions.height)
        const ctx = getContext(canvas)
        const W = canvas.width
        const H = canvas.height

        ctx.fillStyle = background
        ctx.fillRect(0, 0, W, H)

        const margin = Math.round(Math.min(W, H) * 0.07)
        const titleSize = Math.round(H * 0.062)
        const subtitleSize = Math.round(H * 0.028)

        const titleBlock = title.trim()
          ? measurePosterText(ctx, {
              text: title,
              x: margin,
              y: 0,
              maxWidth: W - margin * 2,
              maxFontSize: titleSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
            })
          : null

        const subtitleBlock = subtitle.trim()
          ? measurePosterText(ctx, {
              text: subtitle,
              x: margin,
              y: 0,
              maxWidth: W - margin * 2,
              maxFontSize: subtitleSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
              fontWeight: '500',
            })
          : null

        let contentTop = margin
        if (titleBlock) {
          drawPosterText(ctx, {
            text: title,
            x: margin,
            y: contentTop,
            maxWidth: W - margin * 2,
            maxFontSize: titleSize,
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'left',
          })
          contentTop += titleBlock.height + Math.round(H * 0.012)
        }
        if (subtitleBlock) {
          drawPosterText(ctx, {
            text: subtitle,
            x: margin,
            y: contentTop,
            maxWidth: W - margin * 2,
            maxFontSize: subtitleSize,
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'left',
            fontWeight: '500',
          })
          contentTop += subtitleBlock.height + Math.round(H * 0.03)
        }

        const contentHeight = H - contentTop - margin
        const gap = Math.round(Math.min(W, H) * 0.03)

        if (layout === 'stats') {
          const tiles = planTiles(items.length, W - margin * 2, contentHeight, columns, gap)
          for (const tile of tiles) {
            const item = items[tile.index]
            const colour = colours[tile.index]
            const x = margin + tile.x
            const y = contentTop + tile.y
            ctx.fillStyle = colour
            ctx.fillRect(x, y, tile.width, tile.height)
            ctx.strokeStyle = ink
            ctx.lineWidth = Math.max(2, Math.round(Math.min(W, H) * 0.006))
            ctx.strokeRect(x, y, tile.width, tile.height)

            const valueSize = Math.round(tile.height * 0.32)
            const labelSize = Math.round(tile.height * 0.11)
            const valueBlock = measurePosterText(ctx, {
              text: item.value || '—',
              x: 0,
              y: 0,
              maxWidth: tile.width - gap * 2,
              maxFontSize: valueSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'center',
            })
            const labelBlock = measurePosterText(ctx, {
              text: item.label,
              x: 0,
              y: 0,
              maxWidth: tile.width - gap * 2,
              maxFontSize: labelSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'center',
              fontWeight: '500',
            })
            const noteBlock = item.note
              ? measurePosterText(ctx, {
                  text: item.note,
                  x: 0,
                  y: 0,
                  maxWidth: tile.width - gap * 2,
                  maxFontSize: Math.round(tile.height * 0.085),
                  fontFamily,
                  fill: ink,
                  stroke: '#000000',
                  lineWidth: 0,
                  uppercase: false,
                  align: 'center',
                  fontWeight: '500',
                })
              : null

            const stack =
              valueBlock.height + labelBlock.height + (noteBlock?.height ?? 0) + gap * 2
            let textTop = y + Math.max(gap, (tile.height - stack) / 2)

            drawPosterText(ctx, {
              text: item.value || '—',
              x: x + gap,
              y: textTop,
              maxWidth: tile.width - gap * 2,
              maxFontSize: valueSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'center',
            })
            textTop += valueBlock.height + gap

            drawPosterText(ctx, {
              text: item.label,
              x: x + gap,
              y: textTop,
              maxWidth: tile.width - gap * 2,
              maxFontSize: labelSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'center',
              fontWeight: '500',
            })
            textTop += labelBlock.height

            if (noteBlock) {
              drawPosterText(ctx, {
                text: item.note,
                x: x + gap,
                y: textTop,
                maxWidth: tile.width - gap * 2,
                maxFontSize: Math.round(tile.height * 0.085),
                fontFamily,
                fill: ink,
                stroke: '#000000',
                lineWidth: 0,
                uppercase: false,
                align: 'center',
                fontWeight: '500',
              })
            }
          }
        } else if (layout === 'bars') {
          const labelWidth = Math.round((W - margin * 2) * 0.26)
          const valueWidth = Math.round((W - margin * 2) * 0.16)
          const trackWidth = W - margin * 2 - labelWidth - valueWidth - gap * 2
          const bars = planBars(items, W - margin * 2, contentHeight, gap)
          const barSize = Math.round(H * 0.032)

          for (const bar of bars) {
            const item = items[bar.index]
            const colour = colours[bar.index]
            const y = contentTop + bar.y
            const trackHeight = bar.height
            const barHeight = Math.round(trackHeight * 0.62)
            const barY = y + Math.round((trackHeight - barHeight) / 2)

            drawPosterText(ctx, {
              text: item.label,
              x: margin,
              y: y + Math.round((trackHeight - barSize * 1.05) / 2),
              maxWidth: labelWidth - gap,
              maxFontSize: barSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
              fontWeight: '500',
            })

            ctx.fillStyle = 'rgba(23, 23, 23, 0.12)'
            ctx.fillRect(margin + labelWidth + gap, barY, trackWidth, barHeight)
            ctx.fillStyle = colour
            ctx.fillRect(
              margin + labelWidth + gap,
              barY,
              Math.max(2, Math.round(trackWidth * bar.ratio)),
              barHeight,
            )
            ctx.strokeStyle = ink
            ctx.lineWidth = Math.max(2, Math.round(Math.min(W, H) * 0.004))
            ctx.strokeRect(margin + labelWidth + gap, barY, trackWidth, barHeight)

            drawPosterText(ctx, {
              text: item.value,
              x: margin + labelWidth + gap + trackWidth + gap,
              y: y + Math.round((trackHeight - barSize * 1.05) / 2),
              maxWidth: valueWidth,
              maxFontSize: barSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'right',
            })
          }
        } else if (layout === 'steps') {
          const rowHeight = contentHeight / Math.max(1, items.length)
          const numberSize = Math.round(Math.min(rowHeight * 0.5, W * 0.09))
          const labelSize = Math.round(rowHeight * 0.16)
          const noteSize = Math.round(rowHeight * 0.11)

          items.forEach((item, index) => {
            const y = contentTop + index * rowHeight
            const badge = Math.round(Math.min(rowHeight * 0.55, W * 0.1))
            ctx.fillStyle = colours[index]
            ctx.fillRect(margin, y, badge, badge)
            ctx.strokeStyle = ink
            ctx.lineWidth = Math.max(2, Math.round(Math.min(W, H) * 0.005))
            ctx.strokeRect(margin, y, badge, badge)

            drawPosterText(ctx, {
              text: String(index + 1),
              x: margin,
              y: y + Math.round(badge * 0.16),
              maxWidth: badge,
              maxFontSize: numberSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'center',
            })

            const textX = margin + badge + gap
            const textWidth = W - textX - margin
            drawPosterText(ctx, {
              text: item.label,
              x: textX,
              y: y + Math.round(rowHeight * 0.06),
              maxWidth: textWidth,
              maxFontSize: labelSize,
              fontFamily,
              fill: ink,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
            })
            if (item.value) {
              drawPosterText(ctx, {
                text: item.value,
                x: textX,
                y: y + Math.round(rowHeight * 0.06) + labelSize * 1.1,
                maxWidth: textWidth,
                maxFontSize: noteSize,
                fontFamily,
                fill: ink,
                stroke: '#000000',
                lineWidth: 0,
                uppercase: false,
                align: 'left',
                fontWeight: '500',
              })
            }
          })
        } else {
          // One enormous number with the label under it.
          const item = items[0]
          const valueSize = Math.round(contentHeight * 0.55)
          const valueBlock = measurePosterText(ctx, {
            text: item.value || '—',
            x: margin,
            y: 0,
            maxWidth: W - margin * 2,
            maxFontSize: valueSize,
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'center',
          })
          const labelBlock = measurePosterText(ctx, {
            text: item.label,
            x: margin,
            y: 0,
            maxWidth: W - margin * 2,
            maxFontSize: Math.round(contentHeight * 0.1),
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'center',
            fontWeight: '500',
          })
          const stack = valueBlock.height + labelBlock.height + gap
          let top = contentTop + Math.max(0, (contentHeight - stack) / 2)

          drawPosterText(ctx, {
            text: item.value || '—',
            x: margin,
            y: top,
            maxWidth: W - margin * 2,
            maxFontSize: valueSize,
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'center',
          })
          top += valueBlock.height + gap

          drawPosterText(ctx, {
            text: item.label,
            x: margin,
            y: top,
            maxWidth: W - margin * 2,
            maxFontSize: Math.round(contentHeight * 0.1),
            fontFamily,
            fill: ink,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'center',
            fontWeight: '500',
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
          setError(cause instanceof Error ? cause.message : 'The infographic could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    background,
    columns,
    colours,
    dimensions,
    fontFamily,
    format,
    items,
    layout,
    quality,
    subtitle,
    title,
    ink,
  ])

  const reset = useCallback(() => {
    setTitle('')
    setSubtitle('')
    setItemsText('')
    setBlob(null)
    setError(null)
  }, [])

  const withNumbers = items.filter((item) => numericValue(item.value) !== null).length

  return (
    <ToolShell
      inputTitle="Your numbers"
      outputTitle="Result"
      inputAccent="blue"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Size"
              value={size}
              onChange={setSize}
              options={SIZES.map((entry) => ({ value: entry.value, label: entry.label }))}
            />
            <SelectField
              label="Layout"
              value={layout}
              onChange={(value) => setLayout(value as Layout)}
              options={[
                { value: 'stats', label: 'Statistic tiles' },
                { value: 'bars', label: 'Bars' },
                { value: 'steps', label: 'Numbered steps' },
                { value: 'big', label: 'One big number' },
              ]}
              hint={
                layout === 'bars'
                  ? 'Bars need a number in the value so the lengths can be compared.'
                  : undefined
              }
            />
          </div>

          <div>
            <label className="label" htmlFor="info-title">
              Title
            </label>
            <input
              id="info-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="2025 in numbers"
            />
          </div>
          <div>
            <label className="label" htmlFor="info-subtitle">
              Subtitle <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <input
              id="info-subtitle"
              className="input"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="How the year actually went"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ColorField label="Background" value={background} onChange={setBackground} />
            <ColorField label="Text" value={ink} onChange={setInk} />
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
            {layout === 'stats' && (
              <NumberField
                label="Columns"
                value={columns}
                onChange={setColumns}
                min={1}
                max={4}
                suffix="cols"
              />
            )}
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
          </div>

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
      }
      input={
        <>
          <div>
            <label className="label" htmlFor="info-items">
              One item per line — label | value | note
            </label>
            <textarea
              id="info-items"
              className="input min-h-[160px] font-mono text-xs"
              value={itemsText}
              onChange={(event) => setItemsText(event.target.value)}
              placeholder={'Revenue | £412,000 | up 9%\nNew customers | 1,284'}
            />
            <p className="hint mt-1">
              The parts are separated by a pipe. A note is optional. Add a fourth pipe and a hex
              colour — for example <code className="font-mono">#FFE45C</code> — to colour that item
              yourself.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ResetButton onReset={reset} />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Items" value={String(items.length)} tone="blue" />
            <StatBox
              label="Size"
              value={`${dimensions.width} × ${dimensions.height} px`}
              tone="yellow"
            />
            <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="coral" />
          </StatRow>

          {layout === 'bars' && withNumbers < items.length && (
            <p className="text-[12px] leading-relaxed text-ink-600">
              {items.length - withNumbers} of the {items.length} items have no number in the value, so
              their bars are empty. Put a number in the value to give them a length.
            </p>
          )}

          {previewUrl ? (
            <ImagePreview
              src={previewUrl}
              alt="Infographic preview"
              caption="The infographic preview"
            />
          ) : (
            <p className="text-sm text-ink-400">Type a few numbers to build the infographic.</p>
          )}

          <DownloadBlobButton
            blob={blob}
            filename={withExtension('infographic', OUTPUT_EXTENSIONS[format])}
            label="Download the infographic"
          />

          <div className="card-brutal overflow-x-auto p-3">
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-wide">
              The numbers behind it
            </p>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th className="py-1 pr-3 font-display uppercase tracking-wide">Label</th>
                  <th className="py-1 pr-3 font-display uppercase tracking-wide">Value</th>
                  <th className="py-1 font-display uppercase tracking-wide">Note</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.label}-${index}`} className="border-b border-ink/15">
                    <td className="py-1 pr-3">{item.label}</td>
                    <td className="py-1 pr-3 font-mono">{item.value}</td>
                    <td className="py-1 text-ink-600">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="hint">
            Every number on the graphic is one you typed — nothing is estimated or filled in for
            you. The graphic is drawn in your browser and never uploaded.
          </p>
        </>
      }
    />
  )
}
