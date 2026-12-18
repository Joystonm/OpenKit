import {
  TITLE_FONT_SIZE,
  TITLE_MOBILE_PIXEL_LIMIT,
  TITLE_PIXEL_LIMIT,
  containsPhrase,
  measurePixels,
  phraseWordIndex,
  roundPx,
  splitSegments,
  tokenSimilarity,
  truncateToPixels,
} from './text-measure'

/**
 * Title tag checking.
 *
 * The rules follow Google's own published guidance about title tags plus
 * the pixel behaviour of a desktop SERP. Pixel widths come from the Arial
 * glyph metrics in `text-measure` — a close approximation of how a title
 * looks, not a measurement of a live results page.
 */

/** Character range Google describes as the useful span for a title. */
export const TITLE_MIN_CHARS = 30
export const TITLE_MAX_CHARS = 60
/** Pixel budget for a desktop SERP title. */
export const TITLE_DESKTOP_PIXELS = TITLE_PIXEL_LIMIT
/** Pixel budget for a mobile SERP title. */
export const TITLE_MOBILE_PIXELS = TITLE_MOBILE_PIXEL_LIMIT
/** How similar two titles must be before they count as duplicates. */
export const DUPLICATE_THRESHOLD = 0.8

export type CheckLevel = 'pass' | 'warn' | 'error'

export interface TitleCheck {
  id: string
  label: string
  level: CheckLevel
  detail: string
}

/** A title paired with the path of the page it belongs to. */
export interface SiteTitle {
  title: string
  path: string
}

export interface TitleOptions {
  title: string
  /** The main keyword the page should be about. */
  keyword: string
  /** The brand that should appear in the title, if any. */
  brand: string
  /** Other titles on the same site, used for duplicate detection. */
  otherTitles: SiteTitle[]
}

export interface TitleResult {
  title: string
  chars: number
  words: number
  pixels: number
  mobilePixels: number
  pixelLimit: number
  keywordPosition: number
  keywordFound: boolean
  brandFound: boolean
  checks: TitleCheck[]
  score: number
  duplicates: SiteTitle[]
  /** A mechanically rewritten title that keeps the keyword and fits the budget. */
  suggestion: string
  suggestionNotes: string[]
  /** What the desktop SERP would show. */
  preview: string
}

/** Count the words in a title. */
function wordCount(text: string): number {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).length
}

/** Find titles that duplicate or nearly duplicate the one being checked. */
export function findDuplicateTitles(
  title: string,
  others: SiteTitle[],
  threshold = DUPLICATE_THRESHOLD,
): SiteTitle[] {
  return others
    .filter((other) => other.title.trim().length > 0)
    .map((other) => ({ other, score: tokenSimilarity(title, other.title) }))
    .filter((entry) => entry.score >= threshold)
    .map((entry) => entry.other)
}

/** Words in all caps of three letters or more, used for the shouting check. */
function capsWords(text: string): string[] {
  return (text.match(/\b[A-Z]{3,}\b/g) ?? []).filter((word) => !/^\d+$/.test(word))
}

/**
 * Rewrite a title so the keyword leads, the brand trails, and the whole thing
 * fits the desktop pixel budget. The rewrite is mechanical — it reorders
 * existing segments and trims words — and the notes say what changed.
 */
export function suggestTitle(options: TitleOptions): {
  title: string
  notes: string[]
} {
  const { title, keyword, brand } = options
  const notes: string[] = []
  let working = title.trim()
  if (!working) return { title: '', notes: [] }

  const keywordIndex = keyword.trim() ? phraseWordIndex(working, keyword) : -1
  const segments = splitSegments(working)

  if (keywordIndex > 0 && segments.length > 1) {
    // Move the segment that contains the keyword to the front.
    const keywordSegment = segments.findIndex((segment) =>
      keyword.trim() ? containsPhrase(segment, keyword) : false,
    )
    if (keywordSegment > 0) {
      const [moved] = segments.splice(keywordSegment, 1)
      segments.unshift(moved)
      working = segments.join(' | ')
      notes.push('Moved the keyword to the front of the title.')
    }
  }

  if (brand.trim() && !containsPhrase(working, brand)) {
    working = `${working} | ${brand.trim()}`
    notes.push('Appended the brand name.')
  }

  if (measurePixels(working, TITLE_FONT_SIZE) > TITLE_DESKTOP_PIXELS) {
    const trimmed = truncateToPixels(working, TITLE_DESKTOP_PIXELS, TITLE_FONT_SIZE)
    if (keyword.trim() && !containsPhrase(trimmed.text, keyword)) {
      notes.push('Left the title as it is — trimming it would cut the keyword.')
    } else {
      working = trimmed.text
      notes.push(`Trimmed the title to ${roundPx(measurePixels(working, TITLE_FONT_SIZE))}px.`)
    }
  }

  if (working.length > TITLE_MAX_CHARS) {
    notes.push(
      `Still ${working.length} characters — consider shortening the wording, not just the punctuation.`,
    )
  }

  if (notes.length === 0) notes.push('The title already follows the rules, so no rewrite was needed.')
  return { title: working, notes }
}

/** Run every title rule and build the result. */
export function checkTitle(options: TitleOptions): TitleResult {
  const { title, keyword, brand, otherTitles } = options
  const clean = title.trim()
  const chars = clean.length
  const words = wordCount(clean)
  const pixels = roundPx(measurePixels(clean, TITLE_FONT_SIZE))
  const mobilePixels = roundPx(measurePixels(clean, TITLE_FONT_SIZE))
  const checks: TitleCheck[] = []

  // --- length -------------------------------------------------------------
  if (chars === 0) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'error',
      detail: 'The title is empty.',
    })
  } else if (chars < TITLE_MIN_CHARS) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'warn',
      detail: `${chars} characters — Google suggests around ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS}. Short titles waste space in the results.`,
    })
  } else if (chars > TITLE_MAX_CHARS) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'warn',
      detail: `${chars} characters — Google suggests around ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS}. The end will be cut off on mobile.`,
    })
  } else {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'pass',
      detail: `${chars} characters, inside the ${TITLE_MIN_CHARS}–${TITLE_MAX_CHARS} range.`,
    })
  }

  // --- pixel width --------------------------------------------------------
  if (pixels > TITLE_DESKTOP_PIXELS) {
    checks.push({
      id: 'pixels',
      label: 'Pixel width',
      level: 'warn',
      detail: `About ${pixels}px wide at a 20px font — desktop titles are cut off near ${TITLE_DESKTOP_PIXELS}px.`,
    })
  } else if (mobilePixels > TITLE_MOBILE_PIXELS && pixels <= TITLE_DESKTOP_PIXELS) {
    checks.push({
      id: 'pixels',
      label: 'Pixel width',
      level: 'warn',
      detail: `About ${pixels}px on desktop (limit ${TITLE_DESKTOP_PIXELS}px) but ${mobilePixels}px on mobile, where the cut-off is nearer ${TITLE_MOBILE_PIXELS}px.`,
    })
  } else {
    checks.push({
      id: 'pixels',
      label: 'Pixel width',
      level: 'pass',
      detail: `About ${pixels}px wide — inside the ${TITLE_DESKTOP_PIXELS}px desktop budget.`,
    })
  }

  // --- keyword ------------------------------------------------------------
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
      detail: `The keyword "${keyword}" does not appear in the title.`,
    })
  } else if (keywordPosition > 4) {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'warn',
      detail: `The keyword starts at word ${keywordPosition + 1}. Keywords near the front usually read better and are more likely to survive truncation.`,
    })
  } else {
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: 'pass',
      detail: `The keyword starts at word ${keywordPosition + 1}.`,
    })
  }

  // --- brand --------------------------------------------------------------
  const brandFound = brand.trim() ? containsPhrase(clean, brand) : true
  if (brand.trim() && !brandFound) {
    checks.push({
      id: 'brand',
      label: 'Brand',
      level: 'warn',
      detail: `The brand "${brand}" does not appear in the title.`,
    })
  } else if (brand.trim()) {
    checks.push({
      id: 'brand',
      label: 'Brand',
      level: 'pass',
      detail: 'The brand name is present.',
    })
  }

  // --- all caps -----------------------------------------------------------
  const shouted = capsWords(clean)
  if (shouted.length >= 2) {
    checks.push({
      id: 'caps',
      label: 'Capitalisation',
      level: 'warn',
      detail: `Several words are in all capitals (${shouted.join(', ')}). Google may rewrite the title and caps can look spammy.`,
    })
  } else if (clean === clean.toUpperCase() && /[A-Z]/.test(clean)) {
    checks.push({
      id: 'caps',
      label: 'Capitalisation',
      level: 'warn',
      detail: 'The whole title is in capitals.',
    })
  } else {
    checks.push({
      id: 'caps',
      label: 'Capitalisation',
      level: 'pass',
      detail: 'The title is not written in all capitals.',
    })
  }

  // --- repetition ---------------------------------------------------------
  if (keyword.trim()) {
    const keywordWords = (keyword.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).length
    const occurrences = countOccurrences(clean.toLowerCase(), keyword.toLowerCase())
    if (occurrences > 1 && keywordWords > 1) {
      checks.push({
        id: 'repetition',
        label: 'Repetition',
        level: 'warn',
        detail: `The phrase "${keyword}" appears ${occurrences} times. Repeating a multi-word phrase in a title looks like keyword stuffing.`,
      })
    }
  }

  // --- duplicates ---------------------------------------------------------
  const duplicates = findDuplicateTitles(clean, otherTitles)
  if (duplicates.length > 0) {
    checks.push({
      id: 'duplicates',
      label: 'Duplicate titles',
      level: 'error',
      detail: `${duplicates.length} other page${duplicates.length === 1 ? '' : 's'} share most of the same wording: ${duplicates.map((entry) => entry.path || entry.title).join(', ')}.`,
    })
  } else if (otherTitles.length > 0) {
    checks.push({
      id: 'duplicates',
      label: 'Duplicate titles',
      level: 'pass',
      detail: `Checked against ${otherTitles.length} other title${otherTitles.length === 1 ? '' : 's'} — no close duplicates.`,
    })
  }

  // --- separators ---------------------------------------------------------
  if (/[|]/.test(clean) && (clean.match(/\|/g) ?? []).length > 2) {
    checks.push({
      id: 'separators',
      label: 'Separators',
      level: 'warn',
      detail: 'More than two separators — Google can rewrite titles with many separators, and Google does not always respect the order.',
    })
  }

  const errors = checks.filter((check) => check.level === 'error').length
  const warnings = checks.filter((check) => check.level === 'warn').length
  const score = Math.max(0, 100 - errors * 30 - warnings * 12)

  const suggestion = suggestTitle(options)
  const preview = truncateToPixels(clean, TITLE_DESKTOP_PIXELS, TITLE_FONT_SIZE)

  return {
    title: clean,
    chars,
    words,
    pixels,
    mobilePixels,
    pixelLimit: TITLE_DESKTOP_PIXELS,
    keywordPosition,
    keywordFound,
    brandFound,
    checks,
    score,
    duplicates,
    suggestion: suggestion.title,
    suggestionNotes: suggestion.notes,
    preview: preview.text,
  }
}

/** Count non-overlapping occurrences of a phrase in a lower-cased string. */
export function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0
  let count = 0
  let index = haystack.indexOf(needle)
  while (index !== -1) {
    count += 1
    index = haystack.indexOf(needle, index + needle.length)
  }
  return count
}
