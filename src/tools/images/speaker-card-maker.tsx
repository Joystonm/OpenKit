import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes, loadImage } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  useBlobUrl,
} from './lib/workspace'
import { POSTER_FONTS } from './lib/meme-text'
import { drawSpeakerCard, type SpeakerCardLayout } from './lib/speaker-card'

/**
 * Speaker Card Maker — the picture that announces a talk.
 *
 * The card is drawn from scratch on a canvas: a heavy border, one accent
 * colour, the title, the speaker and the event details. The same routine
 * draws every size, so the Open Graph image and the square card match.
 */

const SIZES = [
  { value: '1200x630', label: 'Open Graph — 1200 × 630', width: 1200, height: 630 },
  { value: '1080x1080', label: 'Square — 1080 × 1080', width: 1080, height: 1080 },
  { value: '1920x1080', label: 'Slide — 1920 × 1080', width: 1920, height: 1080 },
  { value: '1080x1920', label: 'Story — 1080 × 1920', width: 1080, height: 1920 },
]

export default function SpeakerCardMakerTool(_props: ToolComponentProps) {
  const [size, setSize] = useState(SIZES[0].value)
  const [title, setTitle] = useState('Ship faster with a smaller build')
  const [speaker, setSpeaker] = useState('Ada Lovelace')
  const [role, setRole] = useState('Principal Engineer, Analytical Engines')
  const [event, setEvent] = useState('DevConf London')
  const [date, setDate] = useState('14 May 2026')
  const [accent, setAccent] = useState('#FFE45C')
  const [background, setBackground] = useState('#F7F5EF')
  const [textColour, setTextColour] = useState('#171717')
  const [fontFamily, setFontFamily] = useState('"Space Grotesk", Inter, sans-serif')
  const [layout, setLayout] = useState<SpeakerCardLayout>('stack')
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoImage, setPhotoImage] = useState<HTMLImageElement | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)
  const dimensions = useMemo(() => {
    const found = SIZES.find((entry) => entry.value === size) ?? SIZES[0]
    return { width: found.width, height: found.height }
  }, [size])

  useEffect(() => {
    let cancelled = false
    if (!photo) {
      setPhotoImage(null)
      return
    }
    const url = URL.createObjectURL(photo)
    void loadImage(url)
      .then((element) => {
        if (!cancelled) {
          setPhotoImage(element)
          setError(null)
        }
      })
      .catch(() => {
        if (!cancelled) setError('That photo could not be decoded as an image.')
      })
    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [photo])

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!title.trim() && !speaker.trim()) {
        setBlob(null)
        return
      }
      try {
        const canvas = createCanvas(dimensions.width, dimensions.height)
        const ctx = getContext(canvas)

        drawSpeakerCard(ctx, {
          width: dimensions.width,
          height: dimensions.height,
          title,
          speaker,
          role,
          event,
          date,
          photo: photoImage,
          accent,
          background,
          textColour,
          layout,
          fontFamily,
        })

        const result = await encodeCanvas(canvas, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The card could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [
    accent,
    background,
    date,
    dimensions,
    event,
    fontFamily,
    layout,
    photoImage,
    role,
    speaker,
    textColour,
    title,
  ])

  const reset = useCallback(() => {
    setPhoto(null)
    setTitle('')
    setSpeaker('')
    setRole('')
    setEvent('')
    setDate('')
    setBlob(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Talk details"
      outputTitle="Speaker card"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              label="Size"
              value={size}
              onChange={setSize}
              options={SIZES.map((entry) => ({ value: entry.value, label: entry.label }))}
              hint="1200 × 630 is what Open Graph wants for a link preview."
            />
            <SelectField
              label="Layout"
              value={layout}
              onChange={(value) => setLayout(value as SpeakerCardLayout)}
              options={[
                { value: 'stack', label: 'Title on top' },
                { value: 'photo-left', label: 'Photo on the left' },
              ]}
              hint="The photo layout needs a photo."
            />
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <ColorField label="Accent" value={accent} onChange={setAccent} />
            <ColorField label="Background" value={background} onChange={setBackground} />
            <ColorField label="Text" value={textColour} onChange={setTextColour} />
          </div>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => setPhoto(files[0] ?? null)}
            accept="image/*"
            label="Drop a speaker photo here"
            hint="optional — used by the photo layout"
          />

          <div>
            <label className="label" htmlFor="card-title">
              Talk title
            </label>
            <input
              id="card-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ship faster with a smaller build"
            />
          </div>
          <div>
            <label className="label" htmlFor="card-speaker">
              Speaker
            </label>
            <input
              id="card-speaker"
              className="input"
              value={speaker}
              onChange={(event) => setSpeaker(event.target.value)}
              placeholder="Ada Lovelace"
            />
          </div>
          <div>
            <label className="label" htmlFor="card-role">
              Role and company <span className="font-normal text-ink-400">(optional)</span>
            </label>
            <input
              id="card-role"
              className="input"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="Principal Engineer, Analytical Engines"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="card-event">
                Event
              </label>
              <input
                id="card-event"
                className="input"
                value={event}
                onChange={(event) => setEvent(event.target.value)}
                placeholder="DevConf London"
              />
            </div>
            <div>
              <label className="label" htmlFor="card-date">
                Date
              </label>
              <input
                id="card-date"
                className="input"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                placeholder="14 May 2026"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="truncate font-mono text-ink-600">
              {photo ? photo.name : 'No photo'}
            </span>
            <ResetButton onReset={reset} />
          </div>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Size" value={`${dimensions.width} × ${dimensions.height}`} tone="yellow" />
            <StatBox label="Layout" value={layout === 'stack' ? 'Title on top' : 'Photo left'} tone="blue" />
            <StatBox label="Format" value="PNG" tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Speaker card preview" caption="Card preview" />
          ) : (
            <p className="text-sm text-ink-400">Add a title and a speaker name to see the card.</p>
          )}

          <DownloadBlobButton blob={blob} filename="speaker-card.png" label="Download the card" />

          <p className="hint">
            The card is drawn in this tab. Use the 1200 × 630 size for a link preview and the square
            for a social post.
          </p>
        </>
      }
    />
  )
}
