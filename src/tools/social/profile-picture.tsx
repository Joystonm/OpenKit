import { useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { Download, User } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { downloadDataUrl, safeFilename, withExtension } from '@/utils/download'
import { OutputHeading, Tag } from './social-ui'

type Shape = 'circle' | 'square' | 'rounded'

const SHAPES: { id: Shape; label: string; hint: string }[] = [
  { id: 'circle', label: 'Circle', hint: 'Classic avatar, transparent corners' },
  { id: 'square', label: 'Square', hint: 'Full square, no rounding' },
  { id: 'rounded', label: 'Rounded', hint: 'Soft corners, square edges' },
]

const SIZE = 512

/** A small deterministic string hash so the palette never changes for the same name. */
function hashString(value: string): number {
  let hash = 5381
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 33) ^ value.charCodeAt(i)
  }
  return Math.abs(hash)
}

/** Derive initials from a full name: first letters of the first and last word. */
export function initialsFromName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  const first = words[0].charAt(0)
  const last = words[words.length - 1].charAt(0)
  return `${first}${last}`.toUpperCase()
}

/** Build a six-colour palette around a base hue. */
export function paletteFor(seed: string): string[] {
  const hash = hashString(seed === '' ? 'openkit' : seed)
  const baseHue = hash % 360
  const swatches: string[] = []
  const specs: { hueOffset: number; sat: number; light: number }[] = [
    { hueOffset: 0, sat: 78, light: 52 },
    { hueOffset: 18, sat: 82, light: 42 },
    { hueOffset: -18, sat: 72, light: 62 },
    { hueOffset: 36, sat: 68, light: 34 },
    { hueOffset: -36, sat: 84, light: 70 },
    { hueOffset: 180, sat: 46, light: 48 },
  ]
  for (const spec of specs) {
    const hue = (baseHue + spec.hueOffset + 360) % 360
    swatches.push(`hsl(${hue} ${spec.sat}% ${spec.light}%)`)
  }
  return swatches
}

interface Rgb {
  r: number
  g: number
  b: number
}

/**
 * Parse a colour written as `#rgb`, `#rrggbb` or `hsl(h s% l%)` into RGB.
 * Returns null when the string is not a colour we understand.
 */
export function parseColor(value: string): Rgb | null {
  const trimmed = value.trim()

  const hex = trimmed.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const digits = hex[1]
    const full =
      digits.length === 3
        ? digits
            .split('')
            .map((d) => d + d)
            .join('')
        : digits
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
    }
  }

  const hsl = trimmed.match(
    /^hsl\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%\s*\)$/i,
  )
  if (hsl) {
    const h = (Number(hsl[1]) % 360) / 360
    const s = Number(hsl[2]) / 100
    const l = Number(hsl[3]) / 100
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    const channel = (t: number): number => {
      let value = t
      if (value < 0) value += 1
      if (value > 1) value -= 1
      if (value < 1 / 6) return p + (q - p) * 6 * value
      if (value < 1 / 2) return q
      if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6
      return p
    }
    return {
      r: Math.round(channel(h + 1 / 3) * 255),
      g: Math.round(channel(h) * 255),
      b: Math.round(channel(h - 1 / 3) * 255),
    }
  }

  return null
}

/** Convert any supported colour into a `#rrggbb` string. */
export function toHex(value: string, fallback = '#3b82f6'): string {
  const rgb = parseColor(value)
  if (!rgb) return fallback
  const part = (n: number) => n.toString(16).padStart(2, '0')
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`
}

/** Relative luminance of a colour, good enough for contrast choices. */
function luminanceOf(color: string): number {
  const rgb = parseColor(color)
  if (!rgb) return 0.5
  const channel = (raw: number): number => {
    const value = raw / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return (
    0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
  )
}

/** Pick a readable ink or white text colour for a background. */
export function readableText(bg: string): string {
  return luminanceOf(bg) > 0.45 ? '#171717' : '#ffffff'
}

/** Draw a rounded rectangle path (roundRect is not available everywhere). */
function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.arcTo(x + w, y, x + w, y + radius, radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

export default function ProfilePictureMaker({ tool }: ToolComponentProps) {
  const [name, setName] = useState('')
  const [initials, setInitials] = useState('')
  const [bg, setBg] = useState('hsl(212 78% 52%)')
  const [textColor, setTextColor] = useState('#ffffff')
  const [autoText, setAutoText] = useState(true)
  const [shape, setShape] = useState<Shape>('circle')
  const [dataUrl, setDataUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const derivedInitials = useMemo(() => initialsFromName(name), [name])
  const activeInitials = (initials.trim() || derivedInitials).slice(0, 3).toUpperCase()
  const palette = useMemo(() => paletteFor(activeInitials || name), [activeInitials, name])

  const resolvedText = autoText ? readableText(bg) : textColor

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      canvas.width = SIZE
      canvas.height = SIZE
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Your browser blocked 2D canvas rendering.')
      ctx.clearRect(0, 0, SIZE, SIZE)

      // Background shape.
      ctx.fillStyle = toHex(bg, '#3b82f6')
      if (shape === 'circle') {
        ctx.beginPath()
        ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2)
        ctx.fill()
      } else if (shape === 'rounded') {
        roundedRect(ctx, 0, 0, SIZE, SIZE, SIZE * 0.22)
        ctx.fill()
      } else {
        ctx.fillRect(0, 0, SIZE, SIZE)
      }

      // Initials.
      const text = activeInitials
      if (text) {
        const ratio = text.length === 1 ? 0.42 : text.length === 2 ? 0.34 : 0.26
        const fontSize = SIZE * ratio
        ctx.fillStyle = resolvedText
        ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, SIZE / 2, SIZE / 2 + fontSize * 0.04)
      }

      setDataUrl(canvas.toDataURL('image/png'))
      setError(null)
    } catch (e) {
      setDataUrl('')
      setError(e instanceof Error ? e.message : 'The avatar could not be drawn.')
    }
  }, [activeInitials, bg, resolvedText, shape])

  const reset = () => {
    setName('')
    setInitials('')
    setBg('hsl(212 78% 52%)')
    setTextColor('#ffffff')
    setAutoText(true)
    setShape('circle')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Your details"
      outputTitle="Avatar preview"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <ToolInput
            id="pp-name"
            label="Name"
            value={name}
            onChange={setName}
            placeholder="Ada Lovelace"
            hint="Used to derive initials — you can override them below."
          />
          <ToolInput
            id="pp-initials"
            label="Initials"
            value={initials}
            onChange={setInitials}
            placeholder={derivedInitials || 'AL'}
            hint="Up to 3 characters."
          />

          <div>
            <label className="label" htmlFor="pp-bg">
              Background colour
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="pp-bg"
                type="color"
                value={toHex(bg)}
                onChange={(e) => setBg(e.target.value)}
                className="h-10 w-16 cursor-pointer border-2 border-ink bg-card p-1"
              />
              <code className="font-mono text-[11px] text-ink-600">{bg}</code>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="pp-text">
              Text colour
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="pp-text"
                type="color"
                value={toHex(resolvedText, '#ffffff')}
                onChange={(e) => {
                  setAutoText(false)
                  setTextColor(e.target.value)
                }}
                className="h-10 w-16 cursor-pointer border-2 border-ink bg-card p-1"
              />
              <code className="font-mono text-[11px] text-ink-600">{resolvedText}</code>
            </div>
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={autoText}
                onChange={(e) => setAutoText(e.target.checked)}
                className="h-4 w-4 accent-[#171717]"
              />
              Pick a readable text colour automatically
            </label>
          </div>

          <div>
            <span className="label" id="pp-shape-label">
              Shape
            </span>
            <div className="flex flex-col gap-1" role="group" aria-labelledby="pp-shape-label">
              {SHAPES.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-2 border-2 border-ink px-3 py-2 text-sm ${
                    shape === option.id ? 'bg-accent-coral' : 'bg-card'
                  }`}
                >
                  <input
                    type="radio"
                    name="pp-shape"
                    value={option.id}
                    checked={shape === option.id}
                    onChange={() => setShape(option.id)}
                    className="mt-0.5 h-4 w-4 accent-[#171717]"
                  />
                  <span>
                    <span className="font-display font-bold">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-600">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              disabled={!dataUrl}
              onClick={() =>
                downloadDataUrl(dataUrl, withExtension(safeFilename(activeInitials || 'avatar'), 'png'))
              }
            >
              Download PNG
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && <ErrorState message={error} onRetry={reset} />}
        </>
      }
      output={
        <>
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
          <StatRow>
            <StatBox label="Initials" value={activeInitials || '—'} tone="yellow" />
            <StatBox label="Size" value={`${SIZE}×${SIZE}`} tone="mint" />
            <StatBox label="Shape" value={SHAPES.find((s) => s.id === shape)?.label ?? ''} tone="blue" />
            <StatBox label="Format" value="PNG" tone="coral" />
          </StatRow>

          <OutputHeading>Preview</OutputHeading>
          <div className="flex flex-col items-center gap-3 border-2 border-ink bg-card p-4">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt={`Profile picture preview showing the initials ${activeInitials || 'blank'}`}
                className="h-48 w-48 border-2 border-ink object-contain"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center border-2 border-dashed border-ink-200 text-ink-400">
                <User className="h-8 w-8" aria-hidden />
              </div>
            )}
            <div className="flex flex-wrap gap-1">
              <Tag tone="yellow">{bg}</Tag>
              <Tag tone="blue">text {resolvedText}</Tag>
              <Tag>{shape}</Tag>
            </div>
          </div>

          <OutputHeading>Suggested background colours</OutputHeading>
          <p className="hint">Pick one to apply it to the background.</p>
          <div className="flex flex-wrap gap-2">
            {palette.map((colour) => (
              <button
                key={colour}
                type="button"
                onClick={() => setBg(colour)}
                aria-label={`Use background colour ${colour}`}
                className={`h-12 w-12 border-2 border-ink ${
                  bg === colour ? 'ring-4 ring-accent-yellow' : ''
                }`}
                style={{ backgroundColor: colour }}
              />
            ))}
          </div>

          <p className="hint">
            {tool.name} draws the avatar on a canvas in your browser — nothing is uploaded, and the
            PNG is exactly {SIZE}×{SIZE}px.
          </p>
        </>
      }
    />
  )
}
