import { useCallback, useState } from 'react'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import {
  drawBlock,
  drawText,
  fitParagraph,
  fitSingleLine,
  hexToRgb,
} from './lib/poster-draw'
import { friendlyError } from './lib/toolkit'

/**
 * Conference Badge Maker — lays out a printable name badge.
 *
 * The badge is drawn as a vector PDF at one of the sizes events actually use,
 * so it can be printed at home or sent to a print shop.
 */

interface BadgeSize {
  id: string
  label: string
  /** Page width in PDF points (1 point = 1/72 inch). */
  width: number
  height: number
  hint: string
}

/** The badge sizes printed events use. */
const BADGE_SIZES: BadgeSize[] = [
  { id: 'a6', label: 'A6 — 105 × 148 mm', width: 297.6, height: 419.5, hint: 'A6 card, portrait' },
  { id: 'a5', label: 'A5 — 148 × 210 mm', width: 419.5, height: 595.3, hint: 'A5 card, portrait' },
  {
    id: 'badge-4x3',
    label: 'Badge — 4 × 3 in',
    width: 288,
    height: 216,
    hint: 'The common lanyard badge size',
  },
  {
    id: 'badge-3x4',
    label: 'Badge — 3 × 4 in',
    width: 216,
    height: 288,
    hint: 'Portrait lanyard badge',
  },
]

/** How the badge can be printed. */
const LAYOUTS = [
  { value: 'single', label: 'One badge per page' },
  { value: 'sheet', label: 'Two by two on an A4 page' },
]

const PALETTES = [
  { id: 'brutal', label: 'Brutalist', background: '#F7F5EF', accent: '#FFE45C', band: '#171717', text: '#171717', bandText: '#F7F5EF' },
  { id: 'mint', label: 'Mint', background: '#F7F5EF', accent: '#9FE3BE', band: '#171717', text: '#171717', bandText: '#F7F5EF' },
  { id: 'coral', label: 'Coral', background: '#F7F5EF', accent: '#FF8066', band: '#171717', text: '#171717', bandText: '#F7F5EF' },
  { id: 'blue', label: 'Blue', background: '#F7F5EF', accent: '#78A9FF', band: '#171717', text: '#171717', bandText: '#F7F5EF' },
  { id: 'ink', label: 'Ink', background: '#171717', accent: '#FFE45C', band: '#F7F5EF', text: '#F7F5EF', bandText: '#171717' },
]

export default function ConferenceBadgeMakerTool({ tool }: ToolComponentProps) {
  const [size, setSize] = useState('a6')
  const [layout, setLayout] = useState('single')
  const [palette, setPalette] = useState('brutal')
  const [name, setName] = useState('Alex Morgan')
  const [role, setRole] = useState('Principal Engineer')
  const [organisation, setOrganisation] = useState('Northwind Labs')
  const [event, setEvent] = useState('OpenKit Conference 2026')
  const [day, setDay] = useState('Day 1 · Thursday')
  const [includeEvent, setIncludeEvent] = useState(true)
  const [includeRole, setIncludeRole] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const badge = BADGE_SIZES.find((entry) => entry.id === size) ?? BADGE_SIZES[0]
  const colours = PALETTES.find((entry) => entry.id === palette) ?? PALETTES[0]

  const build = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      const heading = await doc.embedFont(StandardFonts.HelveticaBold)
      const body = await doc.embedFont(StandardFonts.Helvetica)

      const background = hexToRgb(colours.background)
      const accent = hexToRgb(colours.accent)
      const ink = hexToRgb(colours.text)
      const band = hexToRgb(colours.band)
      const bandText = hexToRgb(colours.bandText)

      const drawBadge = (
        target: ReturnType<PDFDocument['addPage']>,
        x: number,
        y: number,
        width: number,
        height: number,
      ) => {
        target.drawRectangle({ x, y, width, height, color: background })

        const margin = Math.round(width * 0.08)

        // The coloured header block with the event name.
        const headerHeight = includeEvent ? Math.round(height * 0.16) : 0
        if (includeEvent) {
          drawBlock(target, {
            x,
            y: y + height - headerHeight,
            width,
            height: headerHeight,
            fill: band,
            shadowOffset: 0,
          })
          const label = event.trim() || 'Event'
          const labelSize = fitSingleLine(heading, label, width - margin * 2, headerHeight * 0.42, 9)
          drawText(target, label, {
            x: x + margin,
            y: y + height - headerHeight / 2 - labelSize * 0.35,
            size: labelSize,
            font: heading,
            colour: bandText,
          })
        }

        // The person's name.
        let cursor = y + height - headerHeight - margin
        const nameLabel = name.trim() || 'Your name'
        const nameSize = fitSingleLine(heading, nameLabel, width - margin * 2, height * 0.11, 14)
        drawText(target, nameLabel, {
          x: x + margin,
          y: cursor - nameSize,
          size: nameSize,
          font: heading,
          colour: ink,
        })
        cursor -= nameSize * 1.6

        // The role.
        if (includeRole && role.trim()) {
          const paragraph = fitParagraph(body, role.trim(), width - margin * 2, height * 0.045, 2, 8)
          paragraph.lines.forEach((line, lineIndex) => {
            drawText(target, line, {
              x: x + margin,
              y: cursor - lineIndex * paragraph.size * 1.3,
              size: paragraph.size,
              font: body,
              colour: ink,
            })
          })
          cursor -= paragraph.lines.length * paragraph.size * 1.3 + 6
        }

        // The organisation, on an accent strip.
        const orgLabel = organisation.trim() || 'Your organisation'
        const orgHeight = Math.round(height * 0.11)
        const orgY = y + margin
        drawBlock(target, {
          x: x + margin,
          y: orgY,
          width: width - margin * 2,
          height: orgHeight,
          fill: accent,
          border: ink,
          lineWidth: 2,
          shadowOffset: 3,
        })
        const orgSize = fitSingleLine(heading, orgLabel, width - margin * 2 - 16, orgHeight * 0.44, 8)
        drawText(target, orgLabel, {
          x: x + margin + 8,
          y: orgY + orgHeight / 2 - orgSize * 0.36,
          size: orgSize,
          font: heading,
          colour: ink,
        })

        // The day, under the organisation.
        if (day.trim()) {
          const daySize = Math.max(7, Math.round(height * 0.032))
          drawText(target, day.trim(), {
            x: x + margin,
            y: orgY - daySize * 1.6,
            size: daySize,
            font: body,
            colour: ink,
          })
        }
      }

      if (layout === 'sheet') {
        // Four badges on one A4 page, with cutting lines.
        const a4Width = 595.3
        const a4Height = 841.9
        const sheet = doc.addPage([a4Width, a4Height])
        const gap = 12
        const cellWidth = (a4Width - gap * 3) / 2
        const cellHeight = (a4Height - gap * 3) / 2
        for (let row = 0; row < 2; row += 1) {
          for (let column = 0; column < 2; column += 1) {
            const x = gap + column * (cellWidth + gap)
            const y = a4Height - gap - (row + 1) * cellHeight - row * gap
            const scaled = fitBox(badge, cellWidth, cellHeight)
            drawBadge(sheet, x + (cellWidth - scaled.width) / 2, y + (cellHeight - scaled.height) / 2, scaled.width, scaled.height)
            // A light cutting line around each badge.
            sheet.drawRectangle({
              x,
              y,
              width: cellWidth,
              height: cellHeight,
              borderColor: hexToRgb('#9A9A9A'),
              borderWidth: 0.5,
              borderDashArray: [3, 3],
            })
          }
        }
      } else {
        const single = doc.addPage([badge.width, badge.height])
        drawBadge(single, 0, 0, badge.width, badge.height)
      }

      doc.setTitle('Conference badge')
      doc.setCreator('OpenKit')
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: 'conference-badge.pdf',
      })
    } catch (caught) {
      setError(friendlyError(caught, 'The badge could not be built.'))
    } finally {
      setBusy(false)
    }
  }, [badge, colours, day, event, includeEvent, includeRole, layout, name, organisation, role])

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Badge details"
        outputTitle="PDF"
        inputAccent="yellow"
        outputAccent="mint"
        settings={
          <div className="card-brutal flex flex-col gap-3 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="badge-size">
                  Badge size
                </label>
                <select
                  id="badge-size"
                  className="select"
                  value={size}
                  onChange={(event) => setSize(event.target.value)}
                >
                  {BADGE_SIZES.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
                <p className="hint mt-1">{badge.hint}</p>
              </div>
              <div>
                <label className="label" htmlFor="badge-layout">
                  Printing
                </label>
                <select
                  id="badge-layout"
                  className="select"
                  value={layout}
                  onChange={(event) => setLayout(event.target.value)}
                >
                  {LAYOUTS.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </select>
                <p className="hint mt-1">
                  {layout === 'sheet'
                    ? 'Four badges on A4 with cutting lines.'
                    : 'One badge, sized to print exactly.'}
                </p>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="badge-palette">
                Colour scheme
              </label>
              <select
                id="badge-palette"
                className="select"
                value={palette}
                onChange={(event) => setPalette(event.target.value)}
              >
                {PALETTES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#171717]"
                  checked={includeEvent}
                  onChange={(event) => setIncludeEvent(event.target.checked)}
                />
                Event header
              </label>
              <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#171717]"
                  checked={includeRole}
                  onChange={(event) => setIncludeRole(event.target.checked)}
                />
                Role
              </label>
            </div>
          </div>
        }
        input={
          <>
            <div className="flex flex-col gap-3">
              <div>
                <label className="label" htmlFor="badge-name">
                  Name
                </label>
                <input
                  id="badge-name"
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Alex Morgan"
                />
              </div>
              <div>
                <label className="label" htmlFor="badge-role">
                  Role
                </label>
                <input
                  id="badge-role"
                  className="input"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="Principal Engineer"
                />
              </div>
              <div>
                <label className="label" htmlFor="badge-org">
                  Organisation
                </label>
                <input
                  id="badge-org"
                  className="input"
                  value={organisation}
                  onChange={(event) => setOrganisation(event.target.value)}
                  placeholder="Northwind Labs"
                />
              </div>
              <div>
                <label className="label" htmlFor="badge-event">
                  Event
                </label>
                <input
                  id="badge-event"
                  className="input"
                  value={event}
                  onChange={(event) => setEvent(event.target.value)}
                  placeholder="OpenKit Conference 2026"
                />
              </div>
              <div>
                <label className="label" htmlFor="badge-day">
                  Day or track
                </label>
                <input
                  id="badge-day"
                  className="input"
                  value={day}
                  onChange={(event) => setDay(event.target.value)}
                  placeholder="Day 1 · Thursday"
                />
              </div>
            </div>

            <Button variant="primary" onClick={() => void build()} disabled={busy}>
              {busy ? 'Building…' : 'Build the badge'}
            </Button>
          </>
        }
        output={
          <>
            {error && <ErrorState message={error} onRetry={() => setError(null)} />}

            <StatRow>
              <StatBox label="Size" value={`${Math.round(badge.width)} × ${Math.round(badge.height)} pt`} tone="yellow" />
              <StatBox label="Pages" value={layout === 'sheet' ? 1 : 1} tone="blue" />
              <StatBox label="Layout" value={layout === 'sheet' ? '2 × 2 on A4' : 'One per page'} tone="mint" />
              <StatBox label="File size" value={formatBytes(result?.blob.size ?? 0)} />
            </StatRow>

            <BadgePreview
              name={name}
              role={role}
              organisation={organisation}
              event={event}
              day={day}
              colours={colours}
              includeEvent={includeEvent}
              includeRole={includeRole}
              width={badge.width}
              height={badge.height}
            />

            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download the PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                The PDF is drawn with real vector shapes and selectable text, so it prints crisply at
                any size. Print at 100% — do not fit to the page.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}

/** Scale a badge to fit inside a box without changing its shape. */
function fitBox(
  badge: { width: number; height: number },
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  const scale = Math.min(maxWidth / badge.width, maxHeight / badge.height)
  return { width: badge.width * scale, height: badge.height * scale }
}

/** A preview of the badge, drawn with ordinary elements. */
function BadgePreview({
  name,
  role,
  organisation,
  event,
  day,
  colours,
  includeEvent,
  includeRole,
  width,
  height,
}: {
  name: string
  role: string
  organisation: string
  event: string
  day: string
  colours: { background: string; accent: string; band: string; text: string; bandText: string }
  includeEvent: boolean
  includeRole: boolean
  width: number
  height: number
}) {
  const scale = 220 / width
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex justify-center border-2 border-ink bg-card p-3">
        <div
          className="flex flex-col overflow-hidden border-2 border-ink"
          style={{
            width: width * scale,
            height: height * scale,
            backgroundColor: colours.background,
            color: colours.text,
          }}
        >
          {includeEvent && (
            <div className="px-3 py-1.5" style={{ backgroundColor: colours.band, color: colours.bandText }}>
              <p className="truncate font-display text-[10px] font-bold">{event || 'Event'}</p>
            </div>
          )}
          <div className="flex flex-1 flex-col px-3 py-3">
            <p className="font-display text-sm font-bold leading-tight">{name || 'Your name'}</p>
            {includeRole && role.trim() && (
              <p className="mt-1 text-[10px] leading-snug">{role}</p>
            )}
            <div className="mt-auto">
              <div
                className="border-2 px-2 py-1"
                style={{ backgroundColor: colours.accent, borderColor: colours.text, boxShadow: '2px 2px 0 #171717' }}
              >
                <p className="truncate font-display text-[10px] font-bold">
                  {organisation || 'Your organisation'}
                </p>
              </div>
              {day.trim() && <p className="mt-1 text-[9px]">{day}</p>}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="text-xs text-ink-600">
        Preview — the PDF uses the same layout at full size.
      </figcaption>
    </figure>
  )
}
