/**
 * Shared model for the slide-based PDF tools.
 *
 * A slide is a title, some body text, a bullet list and a set of colours.
 * Both the LinkedIn carousel and the conference badge use the same shape, so
 * the drawing code only has to exist once.
 */

export interface Slide {
  id: string
  /** The big heading. */
  title: string
  /** The paragraph under the heading. */
  body: string
  /** Bullet points, one per line. */
  bullets: string[]
}

let slideCounter = 0

/** Create a slide with a fresh id. */
export function createSlide(partial: Partial<Slide> = {}): Slide {
  slideCounter += 1
  return {
    id: `slide-${slideCounter}`,
    title: partial.title ?? '',
    body: partial.body ?? '',
    bullets: partial.bullets ?? [],
  }
}

/** Split a block of text into bullet lines, dropping the empty ones. */
export function parseBullets(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*[-*•]\s*/, '').trim())
    .filter((line) => line.length > 0)
}

/** Turn the bullet list back into editable text. */
export function bulletsToText(bullets: string[]): string {
  return bullets.join('\n')
}

/** The slide layouts the carousel supports. */
export interface CarouselFormat {
  id: string
  label: string
  /** Page width in PDF points (1 point = 1/72 inch). */
  width: number
  height: number
  hint: string
}

/**
 * The page formats a LinkedIn document or carousel can be uploaded as.
 *
 * The sizes are the pixel dimensions LinkedIn recommends, converted to PDF
 * points at 96 DPI (pixels × 0.75).
 */
export const CAROUSEL_FORMATS: CarouselFormat[] = [
  {
    id: 'square',
    label: 'Square — 1080 × 1080',
    width: 810,
    height: 810,
    hint: 'The safest size for a LinkedIn document post',
  },
  {
    id: 'portrait',
    label: 'Portrait — 1080 × 1350',
    width: 810,
    height: 1012.5,
    hint: 'Takes up more of the feed on a phone',
  },
  {
    id: 'landscape',
    label: 'Landscape — 1200 × 1200',
    width: 900,
    height: 900,
    hint: 'A larger square for slide decks and embeds',
  },
]

/** Find a format by id. */
export function formatById(id: string): CarouselFormat {
  return CAROUSEL_FORMATS.find((format) => format.id === id) ?? CAROUSEL_FORMATS[0]
}
