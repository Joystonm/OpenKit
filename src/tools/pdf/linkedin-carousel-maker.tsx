import { useCallback, useMemo, useState } from 'react'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import type { ToolComponentProps } from '@/types/tool'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes } from '@/utils/download'
import {
  bulletsToText,
  createSlide,
  formatById,
  parseBullets,
  CAROUSEL_FORMATS,
  type Slide,
} from './lib/linkedin-carousel'
import {
  drawBlock,
  drawText,
  fitParagraph,
  fitSingleLine,
  hexToRgb,
  wrapText,
} from './lib/poster-draw'
import { friendlyError } from './lib/toolkit'

/**
 * LinkedIn Carousel Maker — builds a multi-page PDF laid out like a LinkedIn
 * document post.
 *
 * Every slide becomes one PDF page at the size LinkedIn expects, with the
 * neo-brutalist look: heavy black rules, an accent bar and bold type.
 */

interface SlideTheme {
  background: string
  accent: string
  text: string
  muted: string
}

const THEME: SlideTheme = {
  background: '#F7F5EF',
  accent: '#FFE45C',
  text: '#171717',
  muted: '#5C5C5C',
}

export default function LinkedInCarouselMakerTool({ tool }: ToolComponentProps) {
  const [format, setFormat] = useState('square')
  const [slides, setSlides] = useState<Slide[]>(() => [
    createSlide({
      title: 'Your headline goes here',
      body: 'One clear promise about what the reader gets when they finish this document.',
      bullets: ['First point worth making', 'Second point worth making', 'Third point worth making'],
    }),
    createSlide({
      title: 'Point one',
      body: 'Expand on the first idea with a sentence or two of detail.',
      bullets: [],
    }),
  ])
  const [activeIndex, setActiveIndex] = useState(0)
  const [author, setAuthor] = useState('Your name')
  const [handle, setHandle] = useState('@yourhandle')
  const [showNumbers, setShowNumbers] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null)

  const active = slides[activeIndex] ?? slides[0]
  const page = useMemo(() => formatById(format), [format])

  const updateSlide = useCallback((id: string, patch: Partial<Slide>) => {
    setSlides((previous) =>
      previous.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)),
    )
  }, [])

  const moveSlide = useCallback((index: number, delta: number) => {
    setSlides((previous) => {
      const target = index + delta
      if (target < 0 || target >= previous.length) return previous
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
    setActiveIndex((index) => {
      const target = index + delta
      if (target < 0 || target >= slides.length) return index
      return target
    })
  }, [slides.length])

  const addSlide = useCallback(() => {
    const slide = createSlide({ title: 'New slide', body: '', bullets: [] })
    setSlides((previous) => [...previous, slide])
    setActiveIndex(slides.length)
  }, [slides.length])

  const removeSlide = useCallback((id: string) => {
    setSlides((previous) => {
      const next = previous.filter((slide) => slide.id !== id)
      return next.length > 0 ? next : [createSlide()]
    })
    setActiveIndex((index) => Math.max(0, index - 1))
  }, [])

  const build = useCallback(async () => {
    if (slides.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const doc = await PDFDocument.create()
      const heading = await doc.embedFont(StandardFonts.HelveticaBold)
      const body = await doc.embedFont(StandardFonts.Helvetica)

      const background = hexToRgb(THEME.background)
      const accent = hexToRgb(THEME.accent)
      const ink = hexToRgb(THEME.text)
      const muted = hexToRgb(THEME.muted)

      slides.forEach((slide, index) => {
        const pdfPage = doc.addPage([page.width, page.height])
        const margin = Math.round(page.width * 0.075)
        const contentWidth = page.width - margin * 2

        pdfPage.drawRectangle({ x: 0, y: 0, width: page.width, height: page.height, color: background })

        // The accent block behind the headline.
        const headlineSize = fitSingleLine(heading, slide.title || ' ', contentWidth - 40, 64, 24)
        const headlineLines = wrapText(heading, slide.title || ' ', headlineSize, contentWidth - 40)
        const headlineHeight = headlineLines.length * headlineSize * 1.15
        const blockHeight = headlineHeight + 32

        drawBlock(pdfPage, {
          x: margin,
          y: page.height - margin - blockHeight,
          width: contentWidth,
          height: blockHeight,
          fill: accent,
          border: ink,
          lineWidth: 4,
          shadowOffset: 8,
        })

        headlineLines.forEach((line, lineIndex) => {
          drawText(pdfPage, line, {
            x: margin + 20,
            y: page.height - margin - 20 - headlineSize * (lineIndex + 0.82),
            size: headlineSize,
            font: heading,
            colour: ink,
          })
        })

        // The body copy.
        let y = page.height - margin - blockHeight - 40
        if (slide.body.trim()) {
          const paragraph = fitParagraph(body, slide.body, contentWidth, 22, 6)
          paragraph.lines.forEach((line) => {
            drawText(pdfPage, line, {
              x: margin,
              y,
              size: paragraph.size,
              font: body,
              colour: muted,
            })
            y -= paragraph.size * 1.45
          })
          y -= 14
        }

        // The bullet list.
        slide.bullets.forEach((bullet) => {
          if (y < margin + 120) return
          pdfPage.drawRectangle({
            x: margin,
            y: y - 3,
            width: 12,
            height: 12,
            color: ink,
          })
          const bulletLines = wrapText(body, bullet, 20, contentWidth - 30)
          bulletLines.forEach((line, lineIndex) => {
            drawText(pdfPage, line, {
              x: margin + 26,
              y: y - lineIndex * 26,
              size: 20,
              font: body,
              colour: ink,
            })
          })
          y -= Math.max(28, bulletLines.length * 26 + 8)
        })

        // The footer: who wrote it, and which slide this is.
        const footerY = margin
        pdfPage.drawRectangle({
          x: margin,
          y: footerY + 46,
          width: contentWidth,
          height: 3,
          color: ink,
        })
        drawText(pdfPage, author, {
          x: margin,
          y: footerY + 20,
          size: 16,
          font: heading,
          colour: ink,
        })
        drawText(pdfPage, handle, {
          x: margin,
          y: footerY + 2,
          size: 13,
          font: body,
          colour: muted,
        })
        if (showNumbers) {
          drawText(pdfPage, `${index + 1} / ${slides.length}`, {
            x: margin,
            y: footerY + 2,
            size: 13,
            font: body,
            colour: muted,
            align: 'right',
            width: contentWidth,
          })
        }
      })

      doc.setTitle('LinkedIn carousel')
      doc.setCreator('OpenKit')
      const bytes = await doc.save()
      setResult({
        blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
        name: 'linkedin-carousel.pdf',
      })
    } catch (caught) {
      setError(friendlyError(caught, 'The carousel could not be built.'))
    } finally {
      setBusy(false)
    }
  }, [author, handle, page, showNumbers, slides])

  return (
    <div data-tool-id={tool.id} className="min-w-0">
      <ToolShell
        inputTitle="Slides"
        outputTitle="PDF"
        inputAccent="yellow"
        outputAccent="mint"
        settings={
          <div className="card-brutal flex flex-col gap-3 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="carousel-format">
                  Page size
                </label>
                <select
                  id="carousel-format"
                  className="select"
                  value={format}
                  onChange={(event) => setFormat(event.target.value)}
                >
                  {CAROUSEL_FORMATS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
                <p className="hint mt-1">{page.hint}</p>
              </div>
              <div>
                <label className="label" htmlFor="carousel-author">
                  Author
                </label>
                <input
                  id="carousel-author"
                  className="input"
                  value={author}
                  onChange={(event) => setAuthor(event.target.value)}
                  placeholder="Your name"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="carousel-handle">
                  Handle
                </label>
                <input
                  id="carousel-handle"
                  className="input"
                  value={handle}
                  onChange={(event) => setHandle(event.target.value)}
                  placeholder="@yourhandle"
                />
              </div>
              <label className="flex items-center gap-2 self-end font-display text-xs font-bold uppercase tracking-wider">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#171717]"
                  checked={showNumbers}
                  onChange={(event) => setShowNumbers(event.target.checked)}
                />
                Show slide numbers
              </label>
            </div>
          </div>
        }
        input={
          <>
            <ol className="flex flex-col gap-2">
              {slides.map((slide, index) => (
                <li
                  key={slide.id}
                  className={`flex items-center gap-2 border-2 border-ink px-2 py-1.5 ${
                    index === activeIndex ? 'bg-accent-yellow' : 'bg-white'
                  }`}
                >
                  <button
                    type="button"
                    className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink bg-card font-display text-[11px] font-bold"
                    onClick={() => setActiveIndex(index)}
                    aria-label={`Edit slide ${index + 1}`}
                  >
                    {index + 1}
                  </button>
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setActiveIndex(index)}
                  >
                    <span className="block truncate font-display text-xs font-bold">
                      {slide.title || 'Untitled slide'}
                    </span>
                  </button>
                  <IconButton
                    label={`Move slide ${index + 1} up`}
                    variant="ghost"
                    onClick={() => moveSlide(index, -1)}
                    disabled={index === 0}
                  >
                    ↑
                  </IconButton>
                  <IconButton
                    label={`Move slide ${index + 1} down`}
                    variant="ghost"
                    onClick={() => moveSlide(index, 1)}
                    disabled={index === slides.length - 1}
                  >
                    ↓
                  </IconButton>
                  <IconButton
                    label={`Remove slide ${index + 1}`}
                    variant="ghost"
                    onClick={() => removeSlide(slide.id)}
                  >
                    ✕
                  </IconButton>
                </li>
              ))}
            </ol>

            <Button variant="secondary" onClick={addSlide}>
              Add a slide
            </Button>

            {active && (
              <div className="flex flex-col gap-3">
                <div>
                  <label className="label" htmlFor="carousel-title">
                    Headline
                  </label>
                  <input
                    id="carousel-title"
                    className="input"
                    value={active.title}
                    onChange={(event) => updateSlide(active.id, { title: event.target.value })}
                    placeholder="Your headline goes here"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="carousel-body">
                    Paragraph
                  </label>
                  <textarea
                    id="carousel-body"
                    className="textarea text-sm"
                    rows={3}
                    value={active.body}
                    onChange={(event) => updateSlide(active.id, { body: event.target.value })}
                    placeholder="A sentence or two of detail."
                  />
                </div>
                <div>
                  <label className="label" htmlFor="carousel-bullets">
                    Bullets <span className="font-normal text-ink-400">(one per line)</span>
                  </label>
                  <textarea
                    id="carousel-bullets"
                    className="textarea text-sm"
                    rows={4}
                    value={bulletsToText(active.bullets)}
                    onChange={(event) =>
                      updateSlide(active.id, { bullets: parseBullets(event.target.value) })
                    }
                    placeholder={'First point\nSecond point'}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void build()} disabled={busy}>
                {busy ? 'Building…' : 'Build the PDF'}
              </Button>
            </div>
          </>
        }
        output={
          <>
            {error && <ErrorState message={error} onRetry={() => setError(null)} />}

            <StatRow>
              <StatBox label="Slides" value={slides.length} tone="yellow" />
              <StatBox label="Page size" value={`${Math.round(page.width)} × ${Math.round(page.height)} pt`} tone="blue" />
              <StatBox label="Words" value={countWords(slides)} tone="mint" />
              <StatBox label="File size" value={formatBytes(result?.blob.size ?? 0)} />
            </StatRow>

            {active && <SlidePreview slide={active} page={page} index={activeIndex} total={slides.length} />}

            {result ? (
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => downloadBlob(result.blob, result.name)}>
                  Download the PDF
                </Button>
                <p className="font-mono text-[11px] text-ink-600">
                  {result.name} · {formatBytes(result.blob.size)} · {slides.length} pages
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-600">
                Each slide becomes one PDF page at the size LinkedIn expects. Upload the PDF as a
                document post, or export the pages as images if your reader prefers pictures.
              </p>
            )}
          </>
        }
      />
    </div>
  )
}

/** Count the words across every slide. */
function countWords(slides: Slide[]): number {
  let total = 0
  for (const slide of slides) {
    total += slide.title.split(/\s+/).filter(Boolean).length
    total += slide.body.split(/\s+/).filter(Boolean).length
    for (const bullet of slide.bullets) {
      total += bullet.split(/\s+/).filter(Boolean).length
    }
  }
  return total
}

/** A small preview of the slide being edited. */
function SlidePreview({
  slide,
  page,
  index,
  total,
}: {
  slide: Slide
  page: { width: number; height: number }
  index: number
  total: number
}) {
  const scale = 260 / page.width
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex justify-center border-2 border-ink bg-card p-3">
        <div
          className="relative flex flex-col border-2 border-ink"
          style={{
            width: page.width * scale,
            height: page.height * scale,
            backgroundColor: THEME.background,
            boxShadow: '4px 4px 0 #171717',
          }}
        >
          <div
            className="mx-3 mt-3 border-2 border-ink p-2"
            style={{ backgroundColor: THEME.accent, boxShadow: '3px 3px 0 #171717' }}
          >
            <p className="font-display text-[11px] font-bold leading-tight">{slide.title || 'Headline'}</p>
          </div>
          <div className="flex flex-1 flex-col gap-1.5 px-3 pt-3">
            {slide.body.trim() && (
              <p className="text-[8px] leading-snug text-ink-600">{slide.body}</p>
            )}
            {slide.bullets.map((bullet, bulletIndex) => (
              <p key={bulletIndex} className="flex items-start gap-1 text-[8px] leading-snug">
                <span className="mt-[3px] inline-block h-1.5 w-1.5 shrink-0 bg-ink" />
                {bullet}
              </p>
            ))}
          </div>
          <div className="mt-auto px-3 pb-2">
            <div className="border-t-2 border-ink pt-1">
              <p className="text-[7px] font-bold">{index + 1} / {total}</p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="text-xs text-ink-600">
        Preview of slide {index + 1} — the PDF is the same layout at full size.
      </figcaption>
    </figure>
  )
}
