import {
  DESCRIPTION_FONT_SIZE,
  DESCRIPTION_PIXEL_LIMIT,
  containsPhrase,
  measurePixels,
  phraseWordIndex,
  roundPx,
  tokenize,
} from './text-measure'
import { ACTION_VERBS, CTA_PHRASES } from './seo-data'
import type { CheckLevel } from './title-tag'

/**
 * Meta description checking.
 *
 * The length windows come from Google's published guidance; the pixel budget
 * comes from the Arial glyph metrics used for desktop snippets. Google
 * rewrites snippets whenever it thinks a better one exists on the page, so
 * this tool checks what you wrote, not what Google will show.
 */

/** Characters that usually fit before a desktop snippet is cut. */
export const DESCRIPTION_MIN_CHARS = 110
export const DESCRIPTION_MAX_CHARS = 160
/** The cut-off most desktop snippets hit. */
export const DESCRIPTION_DESKTOP_CHARS = 155
/** The cut-off most mobile snippets hit. */
export const DESCRIPTION_MOBILE_CHARS = 120

export interface DescriptionCheck {
  id: string
  label: string
  level: CheckLevel
  detail: string
}

export interface DescriptionOptions {
  description: string
  /** The main keyword the snippet should contain. */
  keyword: string
  /** Extra keywords the snippet should also cover. */
  secondaryKeywords: string[]
  /** The page title, used to spot a description that just repeats it. */
  title: string
}

export interface DescriptionResult {
  description: string
  chars: number
  words: number
  pixels: number
  pixelLimit: number
  keywordFound: boolean
  keywordPosition: number
  secondaryCoverage: { keyword: string; found: boolean }[]
  hasCta: boolean
  ctaPhrase: string | null
  checks: DescriptionCheck[]
  score: number
  /** The text as a desktop snippet would show it. */
  desktopPreview: string
  /** The text as a mobile snippet would show it. */
  mobilePreview: string
  suggestion: string
  suggestionNotes: string[]
}

/** Find a call-to-action phrase in the text. */
export function findCta(text: string): string | null {
  const lower = text.toLowerCase()
  for (const phrase of CTA_PHRASES) {
    if (lower.includes(phrase)) return phrase
  }
  return null
}

/** Count sentences roughly, so a run-on description can be flagged. */
export function countSentences(text: string): number {
  const matches = text.match(/[^.!?]+[.!?]?/g) ?? []
  return matches.filter((part) => part.trim().length > 0).length
}

/** Rewrite the description so the keyword leads, a CTA closes it, and it fits. */
export function suggestDescription(options: DescriptionOptions): {
  text: string
  notes: string[]
} {
  const { description, keyword, title } = options
  const notes: string[] = []
  let working = description.trim()
  if (!working) return { text: '', notes: [] }

  if (keyword.trim()) {
    const position = phraseWordIndex(working, keyword)
    if (position > 0) {
      const sentences = working.split(/(?<=[.!?])\s+/)
      if (sentences.length > 1) {
        const keywordSentence = sentences.findIndex((sentence) =>
          containsPhrase(sentence, keyword),
        )
        if (keywordSentence > 0) {
          const [moved] = sentences.splice(keywordSentence, 1)
          sentences.unshift(moved)
          working = sentences.join(' ')
          notes.push('Moved the sentence with the keyword to the front.')
        }
      }
    }
  }

  if (!findCta(working)) {
    const verb = pickCtaVerb(working)
    working = `${working.replace(/\s+/g, ' ').trim()} ${verb}`
    notes.push(`Added the call to action "${verb}".`)
  }

  if (working.length > DESCRIPTION_MAX_CHARS) {
    const clipped = clipToWords(working, DESCRIPTION_MAX_CHARS)
    if (keyword.trim() && !containsPhrase(clipped, keyword)) {
      notes.push('Left the text as it is — shortening it would cut the keyword.')
    } else {
      working = clipped
      notes.push(`Trimmed the description to ${working.length} characters.`)
    }
  }

  if (title.trim() && working.trim() === title.trim()) {
    notes.push('The description is identical to the title — rewrite it in its own words.')
  }

  if (notes.length === 0) notes.push('The description already follows the rules, so no rewrite was needed.')
  return { text: working, notes }
}

/** Choose a call to action that is not already implied by the text. */
function pickCtaVerb(text: string): string {
  const lower = text.toLowerCase()
  if (/\b(price|pricing|cost|buy|shop|order)\b/.test(lower)) return 'See prices.'
  if (/\b(demo|signup|sign up|register|account)\b/.test(lower)) return 'Start free.'
  if (/\b(guide|tutorial|learn|training)\b/.test(lower)) return 'Learn more.'
  if (/\b(help|support|question|contact)\b/.test(lower)) return 'Contact us.'
  return 'Learn more.'
}

/** Clip text to a character limit on a word boundary, adding an ellipsis. */
export function clipToWords(text: string, limit: number): string {
  const clean = text.trim()
  if (clean.length <= limit) return clean
  const slice = clean.slice(0, limit)
  const lastSpace = slice.lastIndexOf(' ')
  const head = lastSpace > limit * 0.6 ? slice.slice(0, lastSpace) : slice
  return `${head.replace(/[\s,;:.]+$/, '')}…`
}

/** Run every description rule and build the result. */
export function checkDescription(options: DescriptionOptions): DescriptionResult {
  const { description, keyword, secondaryKeywords, title } = options
  const clean = description.trim()
  const chars = clean.length
  const words = tokenize(clean).length
  const pixels = roundPx(measurePixels(clean, DESCRIPTION_FONT_SIZE))
  const checks: DescriptionCheck[] = []

  if (chars === 0) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'error',
      detail: 'The meta description is empty. Google will pull a snippet from the page instead.',
    })
  } else if (chars < DESCRIPTION_MIN_CHARS) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'warn',
      detail: `${chars} characters — Google suggests roughly ${DESCRIPTION_MIN_CHARS}–${DESCRIPTION_MAX_CHARS}. Short descriptions waste space.`,
    })
  } else if (chars > DESCRIPTION_MAX_CHARS) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'warn',
      detail: `${chars} characters — the end will be cut off, usually around ${DESCRIPTION_DESKTOP_CHARS}.`,
    })
  } else {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'pass',
      detail: `${chars} characters, inside the ${DESCRIPTION_MIN_CHARS}–${DESCRIPTION_MAX_CHARS} range.`,
    })
  }

  if (pixels > DESCRIPTION_PIXEL_LIMIT) {
    checks.push({
      id: 'pixels',
      label: 'Pixel width',
      level: 'warn',
      detail: `About ${pixels}px wide — desktop snippets are cut near ${DESCRIPTION_PIXEL_LIMIT}px.`,
    })
  } else {
    checks.push({
      id: 'pixels',
      label: 'Pixel width',
      level: 'pass',
      detail: `About ${pixels}px wide — inside the ${DESCRIPTION_PIXEL_LIMIT}px desktop budget.`,
    })
  }

  const keywordPosition = keyword.trim() ? phraseWordIndex(clean, keyword) : -1
  const keywordFound = keyword.trim() ? keywordPosition >= 0 : true
  if (!keyword.trim()) {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'pass',
      detail: 'No target keyword was supplied, so keyword checks were skipped.',
    })
  } else if (!keywordFound) {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'error',
      detail: `The keyword "${keyword}" is missing from the description.`,
    })
  } else if (keywordPosition > 0 && keywordPosition > words * 0.5) {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'warn',
      detail: `The keyword appears at word ${keywordPosition + 1} of ${words}. Put it in the first half so it survives truncation.`,
    })
  } else {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'pass',
      detail: `The keyword appears at word ${keywordPosition + 1}.`,
    })
  }

  const secondary = secondaryKeywords
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => ({ keyword: entry, found: containsPhrase(clean, entry) }))
  if (secondary.length > 0) {
    const missing = secondary.filter((entry) => !entry.found)
    checks.push({
      id: 'secondary',
      label: 'Secondary keywords',
      level: missing.length === 0 ? 'pass' : 'warn',
      detail:
        missing.length === 0
          ? `All ${secondary.length} secondary keyword${secondary.length === 1 ? '' : 's'} appear in the description.`
          : `Missing ${missing.length} of ${secondary.length} secondary keywords: ${missing.map((entry) => entry.keyword).join(', ')}.`,
    })
  }

  const ctaPhrase = findCta(clean)
  const hasCta = ctaPhrase !== null || ACTION_VERBS.some((verb) => new RegExp(`\\b${verb}\\b`).test(clean.toLowerCase()))
  if (hasCta) {
    checks.push({
      id: 'cta',
      label: 'Call to action',
      level: 'pass',
      detail: ctaPhrase ? `Found the call to action "${ctaPhrase}".` : 'Found an action verb.',
    })
  } else {
    checks.push({
      id: 'cta',
      label: 'Call to action',
      level: 'warn',
      detail: 'No call to action found. A short prompt usually improves the click-through rate of a snippet.',
    })
  }

  if (/\d/.test(clean)) {
    checks.push({
      id: 'number',
      label: 'Specificity',
      level: 'pass',
      detail: 'The description contains a number, which gives the reader a concrete reason to click.',
    })
  }

  if (title.trim() && clean.toLowerCase() === title.trim().toLowerCase()) {
    checks.push({
      id: 'duplicate',
      label: 'Duplicate of the title',
      level: 'warn',
      detail: 'The description repeats the title word for word. Write a second sentence that adds something.',
    })
  }

  const sentences = countSentences(clean)
  if (sentences > 3) {
    checks.push({
      id: 'sentences',
      label: 'Sentences',
      level: 'warn',
      detail: `${sentences} sentences — most snippets show two at most.`,
    })
  }

  const errors = checks.filter((check) => check.level === 'error').length
  const warnings = checks.filter((check) => check.level === 'warn').length
  const score = Math.max(0, 100 - errors * 30 - warnings * 12)

  const suggestion = suggestDescription(options)

  return {
    description: clean,
    chars,
    words,
    pixels,
    pixelLimit: DESCRIPTION_PIXEL_LIMIT,
    keywordFound,
    keywordPosition,
    secondaryCoverage: secondary,
    hasCta,
    ctaPhrase,
    checks,
    score,
    desktopPreview: clipToWords(clean, DESCRIPTION_DESKTOP_CHARS),
    mobilePreview: clipToWords(clean, DESCRIPTION_MOBILE_CHARS),
    suggestion: suggestion.text,
    suggestionNotes: suggestion.notes,
  }
}
