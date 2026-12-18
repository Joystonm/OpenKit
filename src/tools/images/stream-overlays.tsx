import { useCallback, useEffect, useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import { createCanvas, encodeCanvas, getContext } from './lib/canvas'
import {
  ColorField,
  DownloadBlobButton,
  ImagePreview,
  ResetButton,
  SelectField,
  SliderField,
  useBlobUrl,
} from './lib/workspace'
import { POSTER_FONTS } from './lib/meme-text'
import {
  OVERLAY_KINDS,
  OVERLAY_POSITIONS,
  drawOverlay,
  type OverlayKind,
  type OverlayOptions,
} from './lib/overlays'

/**
 * Stream Overlays — the graphics that sit on top of a video feed.
 *
 * The canvas is transparent, so the PNG can be laid over a camera or screen
 * capture in OBS, Streamlabs or an editor without a background to key out.
 */

export default function StreamOverlaysTool(_props: ToolComponentProps) {
  const [kind, setKind] = useState<OverlayKind>('lower-third')
  const [primary, setPrimary] = useState('Ada Lovelace')
  const [secondary, setSecondary] = useState('Principal Engineer')
  const [accent, setAccent] = useState('#FFE45C')
  const [background, setBackground] = useState('#171717')
  const [textColour, setTextColour] = useState('#F7F5EF')
  const [fontFamily, setFontFamily] = useState('"Space Grotesk", Inter, sans-serif')
  const [opacity, setOpacity] = useState(100)
  const [position, setPosition] = useState<OverlayOptions['position']>('bottom-left')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)

  const previewUrl = useBlobUrl(blob)

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!primary.trim() && !secondary.trim()) {
        setBlob(null)
        return
      }
      try {
        const canvas = createCanvas(1920, 1080)
        const ctx = getContext(canvas)

        // A faint grid makes the transparency visible in the preview.
        ctx.strokeStyle = 'rgba(23, 23, 23, 0.08)'
        ctx.lineWidth = 1
        for (let x = 0; x < 1920; x += 60) {
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x, 1080)
          ctx.stroke()
        }
        for (let y = 0; y < 1080; y += 60) {
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(1920, y)
          ctx.stroke()
        }

        drawOverlay(ctx, {
          kind,
          width: 1920,
          height: 1080,
          primary,
          secondary,
          accent,
          background,
          textColour,
          fontFamily,
          opacity: opacity / 100,
          position,
        })

        const result = await encodeCanvas(canvas, 'image/png')
        if (!cancelled) {
          setBlob(result)
          setError(null)
        }
      } catch (cause) {
        if (!cancelled) {
          setBlob(null)
          setError(cause instanceof Error ? cause.message : 'The overlay could not be drawn.')
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [accent, background, fontFamily, kind, opacity, position, primary, secondary, textColour])

  const reset = useCallback(() => {
    setPrimary('')
    setSecondary('')
    setBlob(null)
    setError(null)
  }, [])

  return (
    <ToolShell
      inputTitle="Overlay text"
      outputTitle="Overlay image"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal flex flex-col gap-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Overlay"
              value={kind}
              onChange={(value) => setKind(value as OverlayKind)}
              options={OVERLAY_KINDS.map((entry) => ({ value: entry.value, label: entry.label }))}
              hint={OVERLAY_KINDS.find((entry) => entry.value === kind)?.hint}
            />
            {kind !== 'countdown' && (
              <SelectField
                label="Position"
                value={position}
                onChange={(value) => setPosition(value as OverlayOptions['position'])}
                options={OVERLAY_POSITIONS}
              />
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="overlay-primary">
                {kind === 'countdown' ? 'Number' : 'Main text'}
              </label>
              <textarea
                id="overlay-primary"
                className="textarea"
                rows={kind === 'countdown' ? 1 : 2}
                value={primary}
                onChange={(event) => setPrimary(event.target.value)}
                placeholder={kind === 'countdown' ? '5' : 'Ada Lovelace'}
              />
            </div>
            {kind !== 'countdown' && (
              <div>
                <label className="label" htmlFor="overlay-secondary">
                  Second line <span className="font-normal text-ink-400">(optional)</span>
                </label>
                <textarea
                  id="overlay-secondary"
                  className="textarea"
                  rows={2}
                  value={secondary}
                  onChange={(event) => setSecondary(event.target.value)}
                  placeholder="Principal Engineer"
                />
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ColorField label="Accent" value={accent} onChange={setAccent} />
            <ColorField label="Panel" value={background} onChange={setBackground} />
            <ColorField label="Text" value={textColour} onChange={setTextColour} />
            <SelectField
              label="Font"
              value={fontFamily}
              onChange={setFontFamily}
              options={POSTER_FONTS}
            />
          </div>
          <SliderField
            label="Panel opacity"
            value={opacity}
            onChange={setOpacity}
            min={20}
            max={100}
            step={1}
            format={(value) => `${value}%`}
          />
        </div>
      }
      input={
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-600">
              The frame is 1920 × 1080, so the overlay lines up with a full HD stream.
            </span>
            <ResetButton onReset={reset} />
          </div>

          <p className="hint">
            The countdown is a still frame for a number you type — OBS has its own timer, and this
            gives you the same look for a replay or a recorded segment.
          </p>
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}

          <StatRow>
            <StatBox label="Frame" value="1920 × 1080" tone="yellow" />
            <StatBox label="Overlay" value={OVERLAY_KINDS.find((entry) => entry.value === kind)?.label ?? kind} tone="blue" />
            <StatBox label="Background" value="Transparent" tone="mint" />
            <StatBox label="File size" value={formatBytes(blob?.size ?? 0)} />
          </StatRow>

          {previewUrl ? (
            <ImagePreview src={previewUrl} alt="Overlay preview" caption="Overlay preview" />
          ) : (
            <p className="text-sm text-ink-400">Add some text to see the overlay.</p>
          )}

          <DownloadBlobButton blob={blob} filename="stream-overlay.png" label="Download the overlay" />

          <p className="hint">
            Add the PNG as a browser source or an image source in OBS. The checkerboard in the
            preview is only there to show the transparent areas.
          </p>
        </>
      }
    />
  )
}
