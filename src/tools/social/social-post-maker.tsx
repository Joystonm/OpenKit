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
} from '../images/lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from '../images/lib/workspace'
import { POSTER_FONTS, drawPosterText, measurePosterText } from '../images/lib/meme-text'
import { POST_FORMATS, captionUsage } from './lib/post-sizes'
import { extractHashtags } from './shared'
import type { OutputType } from '../images/lib/canvas'

/**
 * Social Post Maker — designs a post at the exact size a platform expects.
 *
 * The picture, the headline and the body are drawn on a canvas in this tab.
 * The caption is measured against the platform's real character limit, so you
 * can see before you post whether it fits.
 */

type BackgroundKind = 'picture' | 'colour' | 'gradient'
type Vertical = 'top' | 'centre' | 'bottom'

export default function SocialPostMakerTool(_props: ToolComponentProps) {
  const [formatIndex, setFormatIndex] = useState(0)
  const [background, setBackground] = useState<BackgroundKind>('colour')
  const [picture, setPicture] = useState<File | null>(null)
  const [pictureImage, setPictureImage] = useState<HTMLImageElement | null>(null)
  const [pictureError, setPictureError] = useState<string | null>(null)
  const [overlay, setOverlay] = useState(30)
  const [colour, setColour] = useState('#FFE45C')
  const [gradientFrom, setGradientFrom] = useState('#171717')
  const [gradientTo, setGradientTo] = useState('#78A9FF')
  const [headline, setHeadline] = useState('Ship it on Friday')
  const [body, setBody] = useState('Three things that made the launch go smoothly.')
  const [vertical, setVertical] = useState<Vertical>('centre')
  const [titleColour, setTitleColour] = useState('#171717')
  const [bodyColour, setBodyColour] = useState('#171717')
  const [fontFamily, setFontFamily] = useState(POSTER_FONTS[2].value)
  const [caption, setCaption] = useState('')
  const [format, setFormat] = useState<OutputType>('png')
  const [quality, setQuality] = useState(90)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const formatSpec = POST_FORMATS[formatIndex] ?? POST_FORMATS[0]
  const previewUrl = useBlobUrl(blob)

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
      if (background === 'picture' && !pictureImage) {
        setBlob(null)
        return
      }
      if (!headline.trim() && !body.trim()) {
        setBlob(null)
        return
      }

      try {
        const canvas = createCanvas(formatSpec.width, formatSpec.height)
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

        const margin = Math.round(Math.min(canvas.width, canvas.height) * 0.07)
        const maxWidth = canvas.width - margin * 2
        const headlineSize = Math.round(canvas.height * 0.11)
        const bodySize = Math.round(canvas.height * 0.045)

        const headlineBlock = headline.trim()
          ? measurePosterText(ctx, {
              text: headline,
              x: margin,
              y: 0,
              maxWidth,
              maxFontSize: headlineSize,
              fontFamily,
              fill: titleColour,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
            })
          : null

        const bodyBlock = body.trim()
          ? measurePosterText(ctx, {
              text: body,
              x: margin,
              y: 0,
              maxWidth,
              maxFontSize: bodySize,
              fontFamily,
              fill: bodyColour,
              stroke: '#000000',
              lineWidth: 0,
              uppercase: false,
              align: 'left',
              fontWeight: '500',
            })
          : null

        const gap = headlineBlock && bodyBlock ? Math.round(canvas.height * 0.035) : 0
        const total = (headlineBlock?.height ?? 0) + gap + (bodyBlock?.height ?? 0)

        let top = margin
        if (vertical === 'centre') top = (canvas.height - total) / 2
        else if (vertical === 'bottom') top = canvas.height - total - margin

        if (headlineBlock) {
          drawPosterText(ctx, {
            text: headline,
            x: margin,
            y: top,
            maxWidth,
            maxFontSize: headlineSize,
            fontFamily,
            fill: titleColour,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'left',
          })
          top += headlineBlock.height + gap
        }

        if (bodyBlock) {
          drawPosterText(ctx, {
            text: body,
            x: margin,
            y: top,
            maxWidth,
            maxFontSize: bodySize,
            fontFamily,
            fill: bodyColour,
            stroke: '#000000',
            lineWidth: 0,
            uppercase: false,
            align: 'left',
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
          setError(cause instanceof Error ? cause.message : 'The post could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    background,
    body,
    bodyColour,
    colour,
    format,
    formatSpec,
    fontFamily,
    gradientFrom,
    gradientTo,
    headline,
    overlay,
    pictureImage,
    quality,
    titleColour,
    vertical,
  ])

  const reset = useCallback(() => {
    setPicture(null)
    setHeadline('')
    setBody('')
    setCaption('')
    setBlob(null)
    setError(null)
  }, [])

  const usage = useMemo(() => captionUsage(caption, formatSpec.captionLimit), [caption, formatSpec])
  const hashtags = useMemo(() => extractHashtags(caption).length, [caption])
  const tooManyTags = hashtags > formatSpec.hashtagLimit

  return (
    <ToolShell
      inputTitle="Your post"
      outputTitle="Result"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <SelectField
            label="Format"
            value={String(formatIndex)}
            onChange={(value) => setFormatIndex(Number(value))}
            options={POST_FORMATS.map((entry, index) => ({ value: String(index), label: entry.label }))}
            hint={formatSpec.note}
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

          {background === 'picture' && (
            <SliderField
              label="Darken the picture"
              value={overlay}
              onChange={setOverlay}
              min={0}
              max={90}
              step={1}
              format={(value) => `${value}%`}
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
            <label className="label" htmlFor="post-headline">
              Headline
            </label>
            <input
              id="post-headline"
              className="input"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              placeholder="Ship it on Friday"
            />
          </div>
          <div>
            <label className="label" htmlFor="post-body">
              Body text <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <textarea
              id="post-body"
              className="input min-h-[80px]"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Three things that made the launch go smoothly."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
            <SelectField
              label="Text position"
              value={vertical}
              onChange={(value) => setVertical(value as Vertical)}
              options={[
                { value: 'top', label: 'Top' },
                { value: 'centre', label: 'Centre' },
                { value: 'bottom', label: 'Bottom' },
              ]}
            />
            <ColorField label="Headline colour" value={titleColour} onChange={setTitleColour} />
            <ColorField label="Body colour" value={bodyColour} onChange={setBodyColour} />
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
                label="Drop the picture for the post here"
                hint={`It is cropped to fill ${formatSpec.width} × ${formatSpec.height}`}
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

          <div>
            <label className="label" htmlFor="post-caption">
              Caption
            </label>
            <textarea
              id="post-caption"
              className="input min-h-[120px]"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Write the caption you will post with this image."
            />
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <span
                className={`border-2 border-ink px-2 py-1 font-mono ${
                  usage.over ? 'bg-accent-coral/30' : 'bg-accent-mint/40'
                }`}
              >
                {usage.used} / {usage.limit} characters
                {usage.over ? ` — ${-usage.remaining} over` : ''}
              </span>
              <span
                className={`border-2 border-ink px-2 py-1 font-mono ${
                  tooManyTags ? 'bg-accent-coral/30' : 'bg-accent-yellow/50'
                }`}
              >
                {hashtags} hashtags{tooManyTags ? ` — over ${formatSpec.hashtagLimit}` : ''}
              </span>
            </div>
            {usage.over && (
              <p className="mt-2 text-[12px] leading-relaxed text-ink-600">
                {formatSpec.platform} cuts a caption off at {usage.limit} characters, so the end of
                yours will not be seen.
              </p>
            )}
            {tooManyTags && (
              <p className="mt-2 text-[12px] leading-relaxed text-ink-600">
                {formatSpec.platform} stops counting hashtags after{' '}
                {formatSpec.hashtagLimit}. Anything beyond that is treated as ordinary words.
              </p>
            )}
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox
              label="Size"
              value={`${formatSpec.width} × ${formatSpec.height} px`}
              tone="coral"
            />
            <StatBox label="Format" value={OUTPUT_LABELS[format]} tone="blue" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} tone="mint" />
            <StatBox label="Platform" value={formatSpec.platform} tone="yellow" />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Post preview" caption="The post preview" />
          ) : (
            <p className="text-sm text-ink-400">
              {background === 'picture'
                ? 'Add a picture and some words to see the post.'
                : 'Add a headline to see the post.'}
            </p>
          )}

          <DownloadBlobButton
            blob={blob}
            filename={withExtension(
              `social-post-${formatSpec.platform.toLowerCase().replace(/\s+/g, '-')}`,
              OUTPUT_EXTENSIONS[format],
            )}
            label="Download the post"
          />

          <p className="hint">
            The image is drawn at the exact pixel size the platform expects, so nothing is cropped
            when you upload it. Nothing leaves this tab.
          </p>
        </>
      }
    />
  )
}
