/**
 * Heading → anchor slug helpers.
 *
 * The rules follow what GitHub, CommonMark and most static site generators
 * do, so the slugs produced here match the ids real pages use.
 */

export type SlugCase = 'kebab' | 'snake' | 'camel' | 'preserve'
export type SlugSeparator = '-' | '_' | ' ' | ''
export type SlugEncoding = 'none' | 'percent'

export interface SlugOptions {
  case: SlugCase
  separator: SlugSeparator
  encoding: SlugEncoding
  prefix: string
}

export const DEFAULT_SLUG_OPTIONS: SlugOptions = {
  case: 'kebab',
  separator: '-',
  encoding: 'none',
  prefix: '',
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  eacute: 'é',
  egrave: 'è',
  agrave: 'à',
  uuml: 'ü',
  ouml: 'ö',
  auml: 'ä',
  ccedil: 'ç',
}

/** Decode the handful of HTML entities that commonly appear in headings. */
export function decodeBasicEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16)
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()]
    return named ?? match
  })
}

/** Split a heading into its words, ignoring markup, punctuation and accents. */
export function headingWords(text: string): string[] {
  const stripped = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-zA-Z#0-9]+;/g, ' ')
  const decoded = decodeBasicEntities(stripped)
  const folded = decoded
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2010-\u2015]/g, '-')

  return folded
    .split(/[^a-zA-Z0-9]+/)
    .filter((word) => word !== '')
}

/**
 * Turn a heading into an anchor slug.
 *
 * The separator is inserted between words; camelCase joins the words with
 * no separator at all.
 */
export function slugifyHeading(text: string, options: SlugOptions = DEFAULT_SLUG_OPTIONS): string {
  const words = headingWords(text)
  if (words.length === 0) return ''

  let slug: string
  if (options.case === 'camel') {
    slug = words
      .map((word, index) =>
        index === 0
          ? word.toLowerCase()
          : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
      )
      .join('')
  } else if (options.case === 'preserve') {
    slug = words.join(options.separator === '' ? '' : options.separator)
  } else {
    const lowered = words.map((word) => word.toLowerCase())
    slug = lowered.join(options.separator === '' ? '' : options.separator)
  }

  slug = options.prefix + slug
  if (options.encoding === 'percent') {
    slug = encodeURIComponent(slug)
  }
  return slug
}

/**
 * Give repeated slugs a numeric suffix, the way GitHub does
 * (`intro`, `intro-1`, `intro-2`).
 */
export function dedupeSlugs(slugs: string[]): string[] {
  const seen = new Map<string, number>()
  return slugs.map((slug) => {
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    return count === 0 ? slug : `${slug}-${count}`
  })
}

/**
 * Build a link to an anchor. With no page the result is a bare fragment,
 * which points at the current document.
 */
export function buildAnchorHref(slug: string, pageUrl = ''): string {
  const base = pageUrl.trim()
  if (base === '') return `#${slug}`
  return base.includes('#') ? `${base.split('#')[0]}#${slug}` : `${base}#${slug}`
}
