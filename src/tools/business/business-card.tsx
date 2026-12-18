import { useMemo, useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadDataUrl } from '@/utils/download'
import { titleCase } from './shared'

/** 3.5 × 2 inch card rendered at 300 DPI. */
const CARD_WIDTH = 1050
const CARD_HEIGHT = 600

interface Scheme {
  id: string
  name: string
  background: string
  ink: string
  accent: string
  deep: string
}

const SCHEMES: Scheme[] = [
  {
    id: 'classic',
    name: 'Classic Ink',
    background: '#F7F5EF',
    ink: '#171717',
    accent: '#FFE45C',
    deep: '#171717',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    background: '#12203A',
    ink: '#F7F5EF',
    accent: '#78A9FF',
    deep: '#0A1626',
  },
  {
    id: 'forest',
    name: 'Forest',
    background: '#1F3D2B',
    ink: '#F7F5EF',
    accent: '#9FE3BE',
    deep: '#14291D',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    background: '#FFF1E4',
    ink: '#3A2415',
    accent: '#FF8066',
    deep: '#3A2415',
  },
  {
    id: 'violet',
    name: 'Violet',
    background: '#F1EBFF',
    ink: '#2B1D52',
    accent: '#B79CFF',
    deep: '#2B1D52',
  },
  {
    id: 'mono',
    name: 'Mono',
    background: '#FFFFFF',
    ink: '#111111',
    accent: '#111111',
    deep: '#111111',
  },
]

interface FontPair {
  id: string
  name: string
  heading: string
  body: string
}

const FONT_PAIRS: FontPair[] = [
  {
    id: 'grotesk',
    name: 'Space Grotesk / Inter',
    heading: '"Space Grotesk", "Segoe UI", Arial, sans-serif',
    body: 'Inter, "Segoe UI", Arial, sans-serif',
  },
  {
    id: 'serif',
    name: 'Georgia / Helvetica',
    heading: 'Georgia, "Times New Roman", serif',
    body: '"Helvetica Neue", Arial, sans-serif',
  },
  {
    id: 'mono',
    name: 'Courier / Helvetica',
    heading: '"Courier New", ui-monospace, monospace',
    body: '"Helvetica Neue", Arial, sans-serif',
  },
  {
    id: 'impact',
    name: 'Impact / Helvetica',
    heading: 'Impact, "Arial Black", "Segoe UI", sans-serif',
    body: '"Helvetica Neue", Arial, sans-serif',
  },
  {
    id: 'system',
    name: 'System UI',
    heading: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    body: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  },
]

interface CardFields {
  name: string
  title: string
  company: string
  phone: string
  email: string
  website: string
  address: string
  logoText: string
}

const EMPTY: CardFields = {
  name: '',
  title: '',
  company: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  logoText: '',
}

function initialsOf(name: string, fallback: string): string {
  const cleaned = name.trim()
  if (!cleaned) return fallback
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word
    if (context.measureText(candidate).width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  })
  if (current) lines.push(current)
  return lines
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + r, y)
  context.lineTo(x + width - r, y)
  context.quadraticCurveTo(x + width, y, x + width, y + r)
  context.lineTo(x + width, y + height - r)
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  context.lineTo(x + r, y + height)
  context.quadraticCurveTo(x, y + height, x, y + height - r)
  context.lineTo(x, y + r)
  context.quadraticCurveTo(x, y, x + r, y)
  context.closePath()
}

function drawFront(
  context: CanvasRenderingContext2D,
  fields: CardFields,
  scheme: Scheme,
  fonts: FontPair,
) {
  context.fillStyle = scheme.background
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  // Accent spine on the left.
  context.fillStyle = scheme.accent
  context.fillRect(0, 0, 28, CARD_HEIGHT)

  // Logo / initials block.
  const markSize = 150
  const markX = 88
  const markY = 110
  drawRoundedRect(context, markX, markY, markSize, markSize, 26)
  context.fillStyle = scheme.deep
  context.fill()
  context.fillStyle = scheme.accent
  context.font = `bold 66px ${fonts.heading}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(
    initialsOf(fields.name, fields.logoText.trim() || '•'),
    markX + markSize / 2,
    markY + markSize / 2 + 4,
  )

  // Name.
  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  context.fillStyle = scheme.ink
  const nameSize = fields.name.length > 18 ? 54 : 66
  context.font = `bold ${nameSize}px ${fonts.heading}`
  let cursorY = 210
  const nameLines = wrapText(context, fields.name || 'Your Name', CARD_WIDTH - 320)
  nameLines.forEach((line) => {
    context.fillText(line, 300, cursorY)
    cursorY += nameSize * 1.05
  })

  // Accent rule.
  context.fillStyle = scheme.accent
  context.fillRect(300, cursorY - 14, 150, 10)

  // Title and company.
  cursorY += 48
  context.fillStyle = scheme.ink
  if (fields.title) {
    context.font = `32px ${fonts.body}`
    context.fillText(fields.title, 300, cursorY)
    cursorY += 44
  }
  if (fields.company) {
    context.font = `bold 26px ${fonts.body}`
    context.fillText(fields.company.toUpperCase(), 300, cursorY)
  }

  // Contact strip along the bottom of the front.
  context.fillStyle = scheme.deep
  context.fillRect(0, CARD_HEIGHT - 96, CARD_WIDTH, 96)
  context.fillStyle = scheme.accent
  context.fillRect(0, CARD_HEIGHT - 96, CARD_WIDTH, 8)

  context.fillStyle = scheme.background
  context.font = `26px ${fonts.body}`
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  const contacts = [fields.phone, fields.email, fields.website].filter(Boolean)
  const slotWidth = CARD_WIDTH / Math.max(contacts.length, 1)
  contacts.forEach((contact, index) => {
    const text = contact.trim()
    context.fillText(
      text.length > 34 ? `${text.slice(0, 33)}…` : text,
      40 + slotWidth * index,
      CARD_HEIGHT - 46,
    )
  })
}

function drawBack(
  context: CanvasRenderingContext2D,
  fields: CardFields,
  scheme: Scheme,
  fonts: FontPair,
) {
  context.fillStyle = scheme.deep
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  context.fillStyle = scheme.accent
  context.fillRect(0, 0, CARD_WIDTH, 14)

  // Large ghosted mark.
  context.save()
  context.globalAlpha = 0.12
  context.fillStyle = scheme.accent
  context.font = `bold 380px ${fonts.heading}`
  context.textAlign = 'right'
  context.textBaseline = 'alphabetic'
  context.fillText(initialsOf(fields.name, fields.logoText.trim() || '•'), CARD_WIDTH - 60, 430)
  context.restore()

  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  context.fillStyle = scheme.background
  context.font = `bold 34px ${fonts.heading}`
  context.fillText(fields.name || 'Your Name', 80, 130)

  context.fillStyle = scheme.accent
  context.fillRect(80, 152, 110, 8)

  context.fillStyle = scheme.background
  context.font = `26px ${fonts.body}`
  let cursorY = 220
  const lines = [fields.title, fields.company].filter(Boolean)
  lines.forEach((line) => {
    context.fillText(line, 80, cursorY)
    cursorY += 38
  })

  cursorY += 20
  const details = [
    fields.phone && `Phone: ${fields.phone}`,
    fields.email && `Email: ${fields.email}`,
    fields.website && `Web: ${fields.website}`,
  ].filter(Boolean) as string[]
  details.forEach((detail) => {
    context.fillText(detail, 80, cursorY)
    cursorY += 36
  })

  if (fields.address) {
    const addressLines = wrapText(context, fields.address, 460)
    addressLines.forEach((line) => {
      context.fillText(line, 80, cursorY)
      cursorY += 32
    })
  }

  context.fillStyle = scheme.accent
  context.fillRect(0, CARD_HEIGHT - 12, CARD_WIDTH, 12)
}

export default function BusinessCardGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const [fields, setFields] = useState<CardFields>(EMPTY)
  const [schemeId, setSchemeId] = useState(SCHEMES[0].id)
  const [fontId, setFontId] = useState(FONT_PAIRS[0].id)
  const [error, setError] = useState<string | null>(null)

  const scheme = useMemo(
    () => SCHEMES.find((entry) => entry.id === schemeId) ?? SCHEMES[0],
    [schemeId],
  )
  const fonts = useMemo(
    () => FONT_PAIRS.find((entry) => entry.id === fontId) ?? FONT_PAIRS[0],
    [fontId],
  )

  const set = (key: keyof CardFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  const reset = () => {
    setFields(EMPTY)
    setSchemeId(SCHEMES[0].id)
    setFontId(FONT_PAIRS[0].id)
    setError(null)
  }

  const exportPng = (side: 'front' | 'back') => {
    try {
      setError(null)
      const canvas = document.createElement('canvas')
      canvas.width = CARD_WIDTH
      canvas.height = CARD_HEIGHT
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Your browser did not provide a 2D canvas context.')
      if (side === 'front') drawFront(context, fields, scheme, fonts)
      else drawBack(context, fields, scheme, fonts)
      const dataUrl = canvas.toDataURL('image/png')
      const label = fields.name.trim() ? titleCase(fields.name.trim()) : 'business-card'
      downloadDataUrl(
        dataUrl,
        `${label.replace(/\s+/g, '-').toLowerCase()}-${side}.png`,
      )
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The card could not be exported as a PNG.',
      )
    }
  }

  const initials = initialsOf(fields.name, fields.logoText.trim() || '•')

  return (
    <ToolShell
      inputTitle="Card details"
      outputTitle="Preview & export"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="bc-name">
                Name
              </label>
              <input
                id="bc-name"
                className="input"
                value={fields.name}
                onChange={(e) => set('name')(e.target.value)}
                placeholder="Ada Lovelace"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="bc-title">
                Job title
              </label>
              <input
                id="bc-title"
                className="input"
                value={fields.title}
                onChange={(e) => set('title')(e.target.value)}
                placeholder="Founder &amp; Director"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="bc-company">
                Company
              </label>
              <input
                id="bc-company"
                className="input"
                value={fields.company}
                onChange={(e) => set('company')(e.target.value)}
                placeholder="Northwind Studio"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="bc-logo">
                Logo text / initials
              </label>
              <input
                id="bc-logo"
                className="input"
                value={fields.logoText}
                onChange={(e) => set('logoText')(e.target.value)}
                placeholder="NW"
              />
              <p className="hint mt-1">Leave blank to use the initials of your name.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="bc-phone">
                Phone
              </label>
              <input
                id="bc-phone"
                className="input"
                value={fields.phone}
                onChange={(e) => set('phone')(e.target.value)}
                placeholder="+44 20 7946 0958"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="bc-email">
                Email
              </label>
              <input
                id="bc-email"
                className="input"
                type="email"
                value={fields.email}
                onChange={(e) => set('email')(e.target.value)}
                placeholder="ada@northwind.studio"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="bc-website">
                Website
              </label>
              <input
                id="bc-website"
                className="input"
                value={fields.website}
                onChange={(e) => set('website')(e.target.value)}
                placeholder="northwind.studio"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="bc-address">
                Address
              </label>
              <input
                id="bc-address"
                className="input"
                value={fields.address}
                onChange={(e) => set('address')(e.target.value)}
                placeholder="Bristol, UK"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="bc-scheme">
              Colour scheme
            </label>
            <select
              id="bc-scheme"
              className="select"
              value={schemeId}
              onChange={(e) => setSchemeId(e.target.value)}
            >
              {SCHEMES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap gap-2">
              {SCHEMES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSchemeId(entry.id)}
                  aria-label={`Use the ${entry.name} colour scheme`}
                  aria-pressed={entry.id === schemeId}
                  className={`h-9 w-9 border-2 border-ink ${
                    entry.id === schemeId ? 'shadow-brutal-sm' : ''
                  }`}
                  style={{ background: entry.background }}
                >
                  <span
                    className="block h-full w-full"
                    style={{ borderRight: `10px solid ${entry.accent}` }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="bc-fonts">
              Font pairing
            </label>
            <select
              id="bc-fonts"
              className="select"
              value={fontId}
              onChange={(e) => setFontId(e.target.value)}
            >
              {FONT_PAIRS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {error && (
            <ErrorState
              title="PNG export failed"
              message={error}
              onRetry={() => setError(null)}
            />
          )}

          <div className="min-w-0">
            <div className="label">Front</div>
            <div
              className="w-full max-w-[420px] border-2 border-ink"
              style={{ aspectRatio: '1050 / 600', background: scheme.background }}
            >
              <div className="flex h-full w-full flex-col" style={{ borderLeft: `10px solid ${scheme.accent}` }}>
                <div className="flex flex-1 items-center gap-4 p-4">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md font-display text-xl font-bold"
                    style={{ background: scheme.deep, color: scheme.accent }}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div
                      className="truncate font-display text-xl font-bold"
                      style={{ color: scheme.ink, fontFamily: fonts.heading }}
                    >
                      {fields.name || 'Your Name'}
                    </div>
                    <div className="mt-1 h-1 w-16" style={{ background: scheme.accent }} />
                    <div
                      className="mt-2 truncate text-xs"
                      style={{ color: scheme.ink, fontFamily: fonts.body }}
                    >
                      {fields.title}
                    </div>
                    <div
                      className="truncate text-[10px] uppercase tracking-wider"
                      style={{ color: scheme.ink, fontFamily: fonts.body }}
                    >
                      {fields.company}
                    </div>
                  </div>
                </div>
                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-[10px]"
                  style={{ background: scheme.deep, color: scheme.background }}
                >
                  {[fields.phone, fields.email, fields.website]
                    .filter(Boolean)
                    .map((contact, index) => (
                      <span key={`${index}-${contact}`} className="truncate">
                        {contact}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="label">Back</div>
            <div
              className="w-full max-w-[420px] border-2 border-ink p-4"
              style={{ aspectRatio: '1050 / 600', background: scheme.deep, color: scheme.background }}
            >
              <div className="flex h-full w-full flex-col">
                <div className="h-1 w-full" style={{ background: scheme.accent }} />
                <div className="flex flex-1 flex-col p-4">
                  <div
                    className="font-display text-lg font-bold"
                    style={{ fontFamily: fonts.heading }}
                  >
                    {fields.name || 'Your Name'}
                  </div>
                  <div className="mt-1 h-1 w-14" style={{ background: scheme.accent }} />
                  <div className="mt-3 text-xs" style={{ fontFamily: fonts.body }}>
                    {fields.title}
                  </div>
                  <div className="text-xs" style={{ fontFamily: fonts.body }}>
                    {fields.company}
                  </div>
                  <div className="mt-3 flex flex-col gap-1 text-[11px]" style={{ fontFamily: fonts.body }}>
                    {fields.phone && <span>Phone: {fields.phone}</span>}
                    {fields.email && <span>Email: {fields.email}</span>}
                    {fields.website && <span>Web: {fields.website}</span>}
                    {fields.address && <span>{fields.address}</span>}
                  </div>
                </div>
                <div className="h-1 w-full" style={{ background: scheme.accent }} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => exportPng('front')}
            >
              Download front PNG
            </Button>
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() => exportPng('back')}
            >
              Download back PNG
            </Button>
          </div>

          <p className="hint">
            PNGs are rendered on a canvas at {CARD_WIDTH} × {CARD_HEIGHT} px (3.5 × 2 in at 300
            DPI) and downloaded locally — nothing is uploaded.
          </p>
        </>
      }
    />
  )
}
