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
 * YouTube Thumbnail Maker — designs a thumbnail at the exact size YouTube
 * wants.
 *
 * The picture, the title, the subtitle and the badge are drawn on a canvas
 * in this tab. The file size is checked against YouTube's 2 MB limit so a
 * thumbnail that will be rejected is flagged before it is uploaded.
 */

type BackgroundKind = 'picture' | 'colour' | 'gradient'
type Horizontal = 'left' | 'centre' | 'right'
type Vertical = 'top' | 'middle' | 'bottom'

/** The sizes YouTube accepts, with the pixel dimensions it recommends. */
const SIZES: Array<{ value: string; label: string; width: number; height: number }> = [
  { value: '1280x720', label: '1280 × 720 — the recommended size', width: 1280, height: 720 },
  { value: '1920x1080', label: '1920 × 1080 — full HD', width: 1920, height: 1080 },
  { value: '1024x576', label: '1024 × 576 — smaller file', width: 1024, height: 576 },
  { value: '800x450', label: '800 × 450 — smallest', width: 800, height: 450 },
]

/** The maximum size YouTube accepts for a thumbnail, in bytes. */
const YOUTUBE_LIMIT = 2 * 1024 * 1024

export default function YoutubeThumbnailMakerTool(_props: ToolComponentProps) {
  const [size, setSize] = useState('1280x720')
  const [background, setBackground] = useState<BackgroundKind>('picture')
  const [picture, setPicture] = useState<File | null>(null)
  const [pictureImage, setPictureImage] = useState<HTMLImageElement | null>(null)
  const [pictureError, setPictureError] = useState<string | null>(null)
  const [overlay, setOverlay] = useState(35)
  const [colour, setColour] = useState('#171717')
  const [gradientFrom, setGradientFrom] = useState('#171717')
  const [gradientTo, setGradientTo] = useState('#78A9FF')
  const [title, setTitle] = useState('How I Learned To Code')
  const [subtitle, setSubtitle] = useState('The 3 mistakes that stopped me')
  const [badge, setBadge] = useState('')
  const [badgeColour, setBadgeColour] = useState('#FFE45C')
  const [badgeTextColour, setBadgeTextColour] = useState('#171717')
  const [titleColour, setTitleColour] = useState('#FFFFFF')
  const [subtitleColour, setSubtitleColour] = useState('#E8E6DF')
  const [fontFamily, setFontFamily] = useState(POSTER_FONTS[0].value)
  const [horizontal, setHorizontal] = useState<Horizontal>('left')
  const [vertical, setVertical] = useState<Vertical>('middle')
  const [titleSize, setTitleSize] = useState(11)
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(88)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)
  const dimensions = useMemo(() => {
    const found = SIZES.find((entry) => entry.value === size) ?? SIZES[0]
    return { width: found.width, height: found.height }
  }, [size])

  useEffect(() => {
    let cancelled = false
    if (!picture) {
      setPictureImage(null)
      return
    }
    const url = URL.createObjectURL(picture)
    void loadImage(url)
      .then((element) => {
        if (!cancelled) {
          setPictureImage(element)
          setPictureError(null)
        }
      })
      .catch(() => {
        if (!cancelled) setPictureError('That picture could not be decoded as an image.')
      })
    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [picture])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!title.trim() && !subtitle.trim() && !badge.trim()) {
        setBlob(null)
        return
      }
      if (background === 'picture' && !pictureImage) {
        setBlob(null)
        return
      }

      try {
        const canvas = createCanvas(dimensions.width, dimensions.height)
        const ctx = getContext(canvas)

        if (background === 'picture' && pictureImage) {
          drawImageFitted(ctx, pictureImage, 0, 0, canvas.width, canvas.height, 'cover')
          if (overlay > 0) {
            ctx.fillStyle = `rgba(0, 0, 0, ${overlay / 100})`
            ctx.fillRect(0, 0, canvas.width, canvas.height)
          }
        } else if (background === 'gradient') {
          const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
          gradient.addColorStop(0, gradientFrom)
          gradient.addColorStop(1, gradientTo)
          ctx.fillStyle = gradient
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        } else {
          ctx.fillStyle = colour
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        }

        const margin = Math.round(canvas.width * 0.055)
        const maxWidth = canvas.width - margin * 2
        const maxTitleSize = Math.round((canvas.height * titleSize) / 100)
        const maxSubtitleSize = Math.round(canvas.height * 0.062)

        // The text block is always the full width of the frame; the alignment
        // decides where inside that block the words sit.
        const alignValue = horizontal === 'centre' ? 'center' : horizontal
        const x =
          horizontal === 'right' ? canvas.width - margin - maxWidth : margin

        const titleBlock = title.trim()
          ? measurePosterText(ctx, {
              text: title,
              x: 0,
              y: 0,
              maxWidth,
              maxFontSize: maxTitleSize,
              fontFamily,
              fill: titleColour,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: alignValue,
            })
          : null

        const subtitleBlock = subtitle.trim()
          ? measurePosterText(ctx, {
              text: subtitle,
              x: 0,
              y: 0,
              maxWidth,
              maxFontSize: maxSubtitleSize,
              fontFamily,
              fill: subtitleColour,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: alignValue,
            })
          : null

        const badgeHeight = badge.trim() ? Math.round(canvas.height * 0.11) : 0
        const totalHeight =
          (titleBlock?.height ?? 0) +
          (titleBlock && subtitleBlock ? Math.round(canvas.height * 0.03) : 0) +
          (subtitleBlock?.height ?? 0) +
          (badgeHeight ? Math.round(canvas.height * 0.03) : 0)

        let top = margin
        if (vertical === 'middle') top = (canvas.height - totalHeight) / 2
        else if (vertical === 'bottom') top = canvas.height - totalHeight - margin

        if (badge.trim()) {
          const badgeText = badge.toUpperCase()
          ctx.font = `700 ${Math.round(canvas.height * 0.055)}px ${fontFamily}`
          const textWidth = ctx.measureText(badgeText).width
          const padX = Math.round(canvas.height * 0.035)
          const boxWidth = textWidth + padX * 2
          const boxX =
            horizontal === 'left'
              ? margin
              : horizontal === 'right'
                ? canvas.width - margin - boxWidth
                : (canvas.width - boxWidth) / 2
          ctx.fillStyle = badgeColour
          ctx.fillRect(boxX, top, boxWidth, badgeHeight)
          ctx.fillStyle = badgeTextColour
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(badgeText, boxX + boxWidth / 2, top + badgeHeight / 2)
          top += badgeHeight + Math.round(canvas.height * 0.03)
        }

        if (titleBlock) {
          drawPosterText(ctx, {
            text: title,
            x,
            y: top,
            maxWidth,
            maxFontSize: maxTitleSize,
            fontFamily,
            fill: titleColour,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: alignValue,
            shadow: true,
          })
          top += titleBlock.height
          if (subtitleBlock) top += Math.round(canvas.height * 0.03)
        }

        if (subtitleBlock) {
          drawPosterText(ctx, {
            text: subtitle,
            x,
            y: top,
            maxWidth,
            maxFontSize: maxSubtitleSize,
            fontFamily,
            fill: subtitleColour,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: alignValue,
            shadow: true,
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
          setError(cause instanceof Error ? cause.message : 'The thumbnail could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    background,
    badge,
    badgeColour,
    badgeTextColour,
    colour,
    dimensions,
    fontFamily,
    format,
    gradientFrom,
    gradientTo,
    horizontal,
    overlay,
    pictureImage,
    quality,
    subtitle,
    subtitleColour,
    title,
    titleColour,
    titleSize,
    vertical,
  ])

  const reset = useCallback(() => {
    setPicture(null)
    setTitle('')
    setSubtitle('')
    setBadge('')
    setBlob(null)
    setError(null)
  }, [])

  const overLimit = blob !== null && blob.size > YOUTUBE_LIMIT

  return (
    <ToolShell
      inputTitle="Your thumbnail"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Size"
              value={size}
              onChange={setSize}
              options={SIZES.map((entry) => ({ value: entry.value, label: entry.label }))}
              hint="YouTube shows the thumbnail at 210 × 118 pixels, so big shapes read better than small ones."
            />
            <SelectField
              label="Background"
              value={background}
              onChange={(value) => setBackground(value as BackgroundKind)}
              options={[
                { value: 'picture', label: 'A picture' },
                { value: 'colour', label: 'A solid colour' },
                { value: 'gradient', label: 'A gradient' },
              ]}
            />
          </div>

          {background === 'picture' && (
            <SliderField
              label="Darken the picture"
              value={overlay}
              onChange={setOverlay}
              min={0}
              max={90}
              step={1}
              format={(value) => `${value}%`}
              hint="A darker picture makes the words easier to read on a phone."
            />
          )}
          {background === 'colour' && (
            <ColorField label="Background colour" value={colour} onChange={setColour} />
          )}
          {background === 'gradient' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorField label="Gradient from" value={gradientFrom} onChange={setGradientFrom} />
              <ColorField label="Gradient to" value={gradientTo} onChange={setGradientTo} />
            </div>
          )}

          <div>
            <label className="label" htmlFor="yt-title">
              Title
            </label>
            <input
              id="yt-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="How I Learned To Code"
            />
          </div>
          <div>
            <label className="label" htmlFor="yt-subtitle">
              Subtitle <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <input
              id="yt-subtitle"
              className="input"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              placeholder="The 3 mistakes that stopped me"
            />
          </div>
          <div>
            <label className="label" htmlFor="yt-badge">
              Corner badge <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <input
              id="yt-badge"
              className="input"
              value={badge}
              onChange={(event) => setBadge(event.target.value)}
              placeholder="NEW"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
            <SliderField
              label="Title size"
              value={titleSize}
              onChange={setTitleSize}
              min={5}
              max={24}
              step={1}
              format={(value) => `${value}% of height`}
            />
            <SelectField
              label="Title position"
              value={horizontal}
              onChange={(value) => setHorizontal(value as Horizontal)}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'centre', label: 'Centre' },
                { value: 'right', label: 'Right' },
              ]}
            />
            <SelectField
              label="Vertical position"
              value={vertical}
              onChange={(value) => setVertical(value as Vertical)}
              options={[
                { value: 'top', label: 'Top' },
                { value: 'middle', label: 'Middle' },
                { value: 'bottom', label: 'Bottom' },
              ]}
            />
            <ColorField label="Title colour" value={titleColour} onChange={setTitleColour} />
            <ColorField label="Subtitle colour" value={subtitleColour} onChange={setSubtitleColour} />
            <ColorField label="Badge colour" value={badgeColour} onChange={setBadgeColour} />
            <ColorField
              label="Badge text colour"
              value={badgeTextColour}
              onChange={setBadgeTextColour}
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
        </div>
      }
      input={
        <>
          {background === 'picture' && (
            <>
              <FileDrop
                onFiles={(files) => setPicture(files[0] ?? null)}
                accept="image/*"
                label="Drop the background picture here"
                hint="It is cropped to fill the frame"
              />
              {picture && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="truncate font-mono">{picture.name}</span>
                  <ResetButton onReset={reset} />
                </div>
              )}
              {pictureError && <ErrorState message={pictureError} />}
            </>
          )}

          {background !== 'picture' && (
            <div className="flex flex-wrap items-center gap-2">
              <ResetButton onReset={reset} />
            </div>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Size" value={`${dimensions.width} × ${dimensions.height} px`} tone="yellow" />
            <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="blue" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            <StatBox
              label="YouTube limit"
              value={overLimit ? 'Too big' : 'Within 2 MB'}
              tone={overLimit ? 'coral' : 'mint'}
            />
          </StatRow>

          {overLimit && (
            <p className="border-2 border-ink bg-accent-coral/25 px-3 py-2 text-[12px] leading-relaxed">
              This file is {formatBytes(blob.size)}, which is over the 2 MB limit YouTube puts on
              thumbnails. Save it as a JPEG or lower the quality and it will fit.
            </p>
          )}

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Thumbnail preview" caption="Thumbnail preview" />
          ) : (
            <p className="text-sm text-ink-400">
              {background === 'picture'
                ? 'Add a picture and a title to see the thumbnail.'
                : 'Add a title to see the thumbnail.'}
            </p>
          )}

          <DownloadBlobButton
            blob={blob}
            filename={withExtension(picture?.name ?? 'youtube-thumbnail', OUTPUT_EXTENSIONS[format])}
            label="Download the thumbnail"
          />

          <p className="hint">
            The thumbnail is drawn at the exact pixel size YouTube expects, so there is no scaling
            and no cropping when you upload it. Nothing leaves this tab.
          </p>
        </>
      }
    />
  )
}
