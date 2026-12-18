import { tokenize } from './text-measure'
import { URL_STOP_WORDS } from './seo-data'
import type { CheckLevel } from './title-tag'

/**
 * URL slug validation.
 *
 * The limits below are the conventions search engines and CMSs have settled
 * on rather than hard rules — Google will index a long slug, it just does not
 * help. The tool says so.
 */

/** A slug up to this length fits most CMS path limits comfortably. */
export const SLUG_MAX_CHARS = 75
/** Beyond this length a slug is almost always too long to display. */
export const SLUG_HARD_MAX = 100
/** A readable slug rarely needs more words than this. */
export const SLUG_MAX_WORDS = 7

/**
 * Remove the combining marks an accent-stripping normalisation leaves behind.
 *
 * The marks live in the Unicode range U+0300 to U+036F, so the code points
 * are compared numerically rather than written as a character class.
 */
export function stripDiacritics(value: string): string {
  let out = ''
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 0x300 && code <= 0x36f) continue
    out += char
  }
  return out
}

/**
 * The last segment of a slug, without the directory in front of it.
 *
 * The words and the stop words of a slug live in this part, not in the
 * section of the site it sits under.
 */
export function lastSegment(slug: string): string {
  const clean = slug.trim().replace(/[?#].*$/, '')
  const parts = clean.split('/').filter(Boolean)
  return parts.length > 0 ? parts[parts.length - 1] : clean
}

export interface SlugCheck {
  id: string
  label: string
  level: CheckLevel
  detail: string
}

export interface SlugOptions {
  slug: string
  /** The keyword the slug should contain. */
  keyword: string
}

export interface SlugResult {
  slug: string
  chars: number
  words: string[]
  stopWords: string[]
  checks: SlugCheck[]
  score: number
  suggestion: string
  suggestionNotes: string[]
}

/** Words in a slug that are on the stop-word list. */
export function findStopWords(slug: string): string[] {
  return slug
    .split('-')
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0 && URL_STOP_WORDS.includes(word))
}

/**
 * Build a clean slug from a messy one: lower case, ASCII-ish, hyphen
 * separated, stop words removed and the length capped.
 */
export function suggestSlug(slug: string, keyword: string): {
  slug: string
  notes: string[]
} {
  const notes: string[] = []
  const working = slug.trim()
  if (!working) return { slug: '', notes: [] }

  // Split the directory from the last path segment and keep the directory.
  const withoutQuery = working.replace(/[?#].*$/, '')
  const slash = withoutQuery.lastIndexOf('/')
  const directory = slash === -1 ? '' : withoutQuery.slice(0, slash + 1)
  const originalTail = slash === -1 ? withoutQuery : withoutQuery.slice(slash + 1)

  const cleaned = stripDiacritics(originalTail.toLowerCase().normalize('NFKD'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')

  if (cleaned !== originalTail.toLowerCase()) {
    notes.push(
      'Lower-cased the slug and replaced anything that is not a letter or digit with a hyphen.',
    )
  }
  let tail = cleaned

  const stops = findStopWords(tail)
  if (stops.length > 0) {
    const keywordWords = new Set(tokenize(keyword))
    const kept = tail
      .split('-')
      .filter((word) => !URL_STOP_WORDS.includes(word) || keywordWords.has(word))
      .filter(Boolean)
    if (kept.length > 0 && kept.join('-') !== tail) {
      tail = kept.join('-')
      notes.push(`Removed the stop word${stops.length === 1 ? '' : 's'} ${stops.join(', ')}.`)
    }
  }

  if (tail.length > SLUG_MAX_CHARS) {
    const clipped = clipSlug(tail, SLUG_MAX_CHARS)
    const firstKeywordWord = tokenize(keyword)[0]
    if (keyword.trim() && firstKeywordWord && !clipped.split('-').includes(firstKeywordWord)) {
      notes.push('Left the slug as it is — shortening it would cut the keyword.')
    } else {
      tail = clipped
      notes.push(`Trimmed the slug to ${tail.length} characters.`)
    }
  }

  const result = directory + tail

  if (notes.length === 0) notes.push('The slug already follows the rules, so no rewrite was needed.')
  return { slug: result, notes }
}

/** Clip a slug to a character limit without ending on a hyphen. */
function clipSlug(slug: string, limit: number): string {
  const slice = slug.slice(0, limit)
  const lastHyphen = slice.lastIndexOf('-')
  const head = lastHyphen > limit * 0.6 ? slice.slice(0, lastHyphen) : slice
  return head.replace(/-+$/, '')
}

/** Run every slug rule and build the result. */
export function checkSlug(options: SlugOptions): SlugResult {
  const { slug, keyword } = options
  const clean = slug.trim()
  const chars = clean.length
  const tail = lastSegment(clean)
  const words = tail.split('-').filter(Boolean)
  const checks: SlugCheck[] = []

  if (chars === 0) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'error',
      detail: 'The slug is empty.',
    })
  } else if (chars > SLUG_HARD_MAX) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'error',
      detail: `${chars} characters — well past the ${SLUG_MAX_CHARS} characters most sites use.`,
    })
  } else if (chars > SLUG_MAX_CHARS) {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'warn',
      detail: `${chars} characters — aim for under ${SLUG_MAX_CHARS}.`,
    })
  } else {
    checks.push({
      id: 'length',
      label: 'Length',
      level: 'pass',
      detail: `${chars} characters — inside the ${SLUG_MAX_CHARS}-character guideline.`,
    })
  }

  if (clean !== clean.toLowerCase()) {
    checks.push({
      id: 'case',
      label: 'Lower case',
      level: 'warn',
      detail:
        'The slug contains capitals. Lower case keeps URLs consistent and avoids case-sensitivity issues on some servers.',
    })
  } else if (chars > 0) {
    checks.push({
      id: 'case',
      label: 'Lower case',
      level: 'pass',
      detail: 'The slug is lower case.',
    })
  }

  if (clean.includes('_')) {
    checks.push({
      id: 'separators',
      label: 'Separators',
      level: 'warn',
      detail: 'The slug uses underscores. Hyphens are the conventional separator between words.',
    })
  }
  if (clean.startsWith('-') || clean.endsWith('-')) {
    checks.push({
      id: 'hyphens',
      label: 'Hyphens',
      level: 'error',
      detail: 'The slug starts or ends with a hyphen.',
    })
  } else if (clean.includes('--')) {
    checks.push({
      id: 'hyphens',
      label: 'Hyphens',
      level: 'warn',
      detail: 'The slug contains a double hyphen.',
    })
  } else if (chars > 0) {
    checks.push({
      id: 'hyphens',
      label: 'Hyphens',
      level: 'pass',
      detail: 'Words are separated by single hyphens.',
    })
  }

  if (!/^[a-z0-9\-/]*$/.test(clean)) {
    checks.push({
      id: 'characters',
      label: 'Characters',
      level: 'warn',
      detail:
        'The slug contains characters that may be percent-encoded. Stick to letters, digits and hyphens.',
    })
  }

  const stops = findStopWords(tail)
  if (stops.length > 0) {
    checks.push({
      id: 'stop-words',
      label: 'Stop words',
      level: 'warn',
      detail: `The slug contains ${stops.length} stop word${stops.length === 1 ? '' : 's'} (${stops.join(', ')}). Removing them shortens the URL without losing meaning.`,
    })
  } else if (chars > 0) {
    checks.push({
      id: 'stop-words',
      label: 'Stop words',
      level: 'pass',
      detail: 'The slug contains no stop words.',
    })
  }

  if (words.length > SLUG_MAX_WORDS) {
    checks.push({
      id: 'readability',
      label: 'Readability',
      level: 'warn',
      detail: `${words.length} words — a slug with more than ${SLUG_MAX_WORDS} is hard to read at a glance.`,
    })
  } else if (words.length === 1 && chars > 30) {
    checks.push({
      id: 'readability',
      label: 'Readability',
      level: 'warn',
      detail: 'One very long word — hyphens would make it easier to read.',
    })
  } else if (chars > 0) {
    checks.push({
      id: 'readability',
      label: 'Readability',
      level: 'pass',
      detail: `${words.length} word${words.length === 1 ? '' : 's'} — easy to scan.`,
    })
  }

  if (/\.(html?|php|aspx?|jsp)$/i.test(clean)) {
    checks.push({
      id: 'extension',
      label: 'File extension',
      level: 'warn',
      detail: 'The slug ends in a file extension. Clean URLs work better without one.',
    })
  }

  if (keyword.trim()) {
    const keywordWords = tokenize(keyword)
    const slugWords = tokenize(clean)
    const found = keywordWords.every((word) => slugWords.includes(word))
    checks.push({
      id: 'keyword',
      label: 'Keyword',
      level: found ? 'pass' : 'warn',
      detail: found
        ? 'Every word of the target keyword appears in the slug.'
        : `The keyword "${keyword}" is not fully represented in the slug.`,
    })
  }

  const errors = checks.filter((check) => check.level === 'error').length
  const warnings = checks.filter((check) => check.level === 'warn').length
  const score = Math.max(0, 100 - errors * 30 - warnings * 12)

  const suggestion = suggestSlug(clean, keyword)

  return {
    slug: clean,
    chars,
    words,
    stopWords: stops,
    checks,
    score,
    suggestion: suggestion.slug,
    suggestionNotes: suggestion.notes,
  }
}
