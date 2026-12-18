import { ISO_3166_1_ALPHA2, ISO_639_1 } from './seo-data'

/**
 * hreflang annotation builder.
 *
 * Takes a table of locale and URL pairs and produces the two things Google
 * expects: the `<link rel="alternate">` tags for the page head, and the
 * `<xhtml:link>` annotations for a sitemap. It also checks reciprocity —
 * every locale version of a page has to list all the others, and the set of
 * locales has to match across the pages of a site.
 */

export interface HreflangEntry {
  /** The page the annotation belongs to. */
  page: string
  /** The locale code, such as `en-GB` or `x-default`. */
  locale: string
  /** The URL of that locale version. */
  url: string
}

export interface HreflangIssue {
  level: 'error' | 'warn' | 'info'
  code: string
  message: string
  page?: string
  locale?: string
}

export interface HreflangPage {
  page: string
  entries: HreflangEntry[]
  /** The link tags for the page head. */
  linkTags: string[]
  /** The sitemap annotations for the page. */
  sitemapAnnotations: string[]
  /** The locale codes on this page. */
  locales: string[]
  issues: HreflangIssue[]
  /** True when this page lists every locale every other page lists. */
  reciprocal: boolean
}

export interface HreflangResult {
  pages: HreflangPage[]
  issues: HreflangIssue[]
  /** The whole set as a JSON array of annotation objects. */
  annotations: { page: string; locale: string; url: string }[]
  /** A ready-to-paste sitemap urlset fragment. */
  sitemapXml: string
  /** Every distinct locale used on the site. */
  locales: string[]
  valid: boolean
  summary: string[]
}

/** Parse a pasted table of locale and URL pairs. */
export function parseHreflangRows(text: string): HreflangEntry[] {
  const entries: HreflangEntry[] = []

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line
      .split(/\s*[|,\t]\s*/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0)

    if (parts.length < 2) continue

    if (parts.length >= 3) {
      entries.push({ page: parts[0], locale: parts[1], url: parts.slice(2).join('|') })
    } else {
      entries.push({ page: 'default', locale: parts[0], url: parts[1] })
    }
  }

  return entries
}

/**
 * Check a locale code. Returns null when the code is well formed, otherwise
 * a message explaining the problem.
 */
export function validateLocale(locale: string): string | null {
  const code = locale.trim()
  if (!code) return 'The locale is empty.'
  if (code.toLowerCase() === 'x-default') return null

  const parts = code.split('-')
  const language = parts[0].toLowerCase()

  if (!ISO_639_1.includes(language)) {
    return `"${language}" is not an ISO 639-1 language code.`
  }
  if (parts.length === 1) return null

  if (parts.length === 2) {
    const region = parts[1].toUpperCase()
    if (!/^[A-Z]{2}$/.test(region)) {
      return `"${parts[1]}" is not a valid region or script subtag.`
    }
    if (!ISO_3166_1_ALPHA2.includes(region)) {
      return `"${region}" is not a known ISO 3166-1 country code.`
    }
    return null
  }

  if (parts.length === 3) {
    const script = parts[1]
    if (!/^[A-Z][a-z]{3}$/.test(script)) {
      return `"${script}" is not a valid script subtag.`
    }
    const region = parts[2].toUpperCase()
    if (!/^[A-Z]{2}$/.test(region)) {
      return `"${parts[2]}" is not a valid region subtag.`
    }
    if (!ISO_3166_1_ALPHA2.includes(region)) {
      return `"${region}" is not a known ISO 3166-1 country code.`
    }
    return null
  }

  return 'A locale code has at most three subtags: language, script and region.'
}

/** Escape a value for an HTML attribute. */
function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Escape a value for XML character data. */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Build the hreflang annotations and check them.
 *
 * Reciprocity means two things: within a page every locale appears exactly
 * once and points at a unique URL, and across the pages of a site the set of
 * locales is the same — otherwise one language version is missing from
 * another and Google drops the annotations.
 */
export function buildHreflang(entries: HreflangEntry[]): HreflangResult {
  const issues: HreflangIssue[] = []
  const summary: string[] = []

  const pageMap = new Map<string, HreflangEntry[]>()
  for (const entry of entries) {
    const list = pageMap.get(entry.page) ?? []
    list.push(entry)
    pageMap.set(entry.page, list)
  }

  // The set of locales every page is expected to carry.
  const localeSets = new Map<string, Set<string>>()
  for (const [page, list] of pageMap) {
    localeSets.set(page, new Set(list.map((entry) => entry.locale)))
  }
  const allLocales = new Set<string>()
  for (const set of localeSets.values()) {
    for (const locale of set) allLocales.add(locale)
  }

  const pages: HreflangPage[] = []

  for (const [page, list] of pageMap) {
    const pageIssues: HreflangIssue[] = []
    const seenLocales = new Set<string>()
    const seenUrls = new Map<string, string>()

    for (const entry of list) {
      const localeProblem = validateLocale(entry.locale)
      if (localeProblem) {
        const issue: HreflangIssue = {
          level: 'error',
          code: 'invalid-locale',
          page,
          locale: entry.locale,
          message: `${localeProblem} Google ignores annotations it cannot read.`,
        }
        pageIssues.push(issue)
        issues.push(issue)
      }

      if (seenLocales.has(entry.locale)) {
        const issue: HreflangIssue = {
          level: 'error',
          code: 'duplicate-locale',
          page,
          locale: entry.locale,
          message: `The locale "${entry.locale}" is listed twice on this page.`,
        }
        pageIssues.push(issue)
        issues.push(issue)
      }
      seenLocales.add(entry.locale)

      const previous = seenUrls.get(entry.url)
      if (previous) {
        const issue: HreflangIssue = {
          level: 'error',
          code: 'duplicate-url',
          page,
          locale: entry.locale,
          message: `"${entry.url}" is already used by the locale "${previous}" on this page. Each locale needs its own URL.`,
        }
        pageIssues.push(issue)
        issues.push(issue)
      } else {
        seenUrls.set(entry.url, entry.locale)
      }

      if (!/^https?:\/\//i.test(entry.url)) {
        const issue: HreflangIssue = {
          level: 'warn',
          code: 'relative-url',
          page,
          locale: entry.locale,
          message: `"${entry.url}" is not an absolute URL. hreflang annotations must point at a full https:// address.`,
        }
        pageIssues.push(issue)
        issues.push(issue)
      }
    }

    const locales = [...seenLocales]
    const missing = [...allLocales].filter((locale) => !seenLocales.has(locale))
    let reciprocal = missing.length === 0

    if (missing.length > 0) {
      reciprocal = false
      const issue: HreflangIssue = {
        level: 'error',
        code: 'not-reciprocal',
        page,
        message: `This page is missing the locale${missing.length === 1 ? '' : 's'} ${missing.join(', ')}. Every version of a page has to list every other version, or Google ignores the annotations.`,
      }
      pageIssues.push(issue)
      issues.push(issue)
    }

    const defaultEntries = list.filter((entry) => entry.locale.toLowerCase() === 'x-default')
    if (defaultEntries.length > 1) {
      const issue: HreflangIssue = {
        level: 'error',
        code: 'duplicate-default',
        page,
        message: 'x-default is listed more than once on this page.',
      }
      pageIssues.push(issue)
      issues.push(issue)
    }

    const linkTags = list.map(
      (entry) =>
        `<link rel="alternate" hreflang="${escapeAttribute(entry.locale)}" href="${escapeAttribute(entry.url)}">`,
    )
    if (defaultEntries.length === 0 && list.length > 1) {
      linkTags.push(
        '<link rel="alternate" hreflang="x-default" href="REPLACE_WITH_YOUR_DEFAULT_LANGUAGE_URL">',
      )
      const issue: HreflangIssue = {
        level: 'info',
        code: 'no-default',
        page,
        message:
          'No x-default was listed, so a placeholder was added. Point it at the page for users whose language matches none of the others.',
      }
      pageIssues.push(issue)
      issues.push(issue)
    }

    const sitemapAnnotations = list.map(
      (entry) =>
        `    <xhtml:link rel="alternate" hreflang="${escapeAttribute(entry.locale)}" href="${escapeAttribute(entry.url)}"/>`,
    )

    pages.push({
      page,
      entries: list,
      linkTags,
      sitemapAnnotations,
      locales,
      issues: pageIssues,
      reciprocal,
    })
  }

  const annotations = entries.map((entry) => ({
    page: entry.page,
    locale: entry.locale,
    url: entry.url,
  }))

  const sitemapXml = buildSitemapXml(pages)

  const errors = issues.filter((issue) => issue.level === 'error').length
  const warnings = issues.filter((issue) => issue.level === 'warn').length

  summary.push(
    `${pages.length} page${pages.length === 1 ? '' : 's'} and ${entries.length} annotation${entries.length === 1 ? '' : 's'} built.`,
  )
  if (errors > 0) summary.push(`${errors} problem${errors === 1 ? '' : 's'} will stop Google reading the annotations.`)
  if (warnings > 0) summary.push(`${warnings} thing${warnings === 1 ? '' : 's'} to review.`)
  if (entries.length === 0) summary.push('Paste a table of locale and URL pairs to build the annotations.')

  return {
    pages,
    issues,
    annotations,
    sitemapXml,
    locales: [...allLocales],
    valid: errors === 0,
    summary,
  }
}

/** Build a sitemap fragment that carries the hreflang annotations. */
function buildSitemapXml(pages: HreflangPage[]): string {
  const lines: string[] = []
  lines.push('<?xml version="1.0" encoding="UTF-8"?>')
  lines.push(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  )
  for (const page of pages) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(page.entries[0]?.url ?? '')}</loc>`)
    for (const annotation of page.sitemapAnnotations) {
      lines.push(annotation)
    }
    lines.push('  </url>')
  }
  lines.push('</urlset>')
  return lines.join('\n')
}

/**
 * Check that every locale version of a page lists all the others.
 *
 * Returns the locales missing from each page, keyed by page.
 */
export function findReciprocityGaps(
  entries: HreflangEntry[],
): Record<string, string[]> {
  const byPage = new Map<string, Set<string>>()
  for (const entry of entries) {
    const set = byPage.get(entry.page) ?? new Set<string>()
    set.add(entry.locale)
    byPage.set(entry.page, set)
  }

  const all = new Set<string>()
  for (const set of byPage.values()) {
    for (const locale of set) all.add(locale)
  }

  const gaps: Record<string, string[]> = {}
  for (const [page, locales] of byPage) {
    const missing = [...all].filter((locale) => !locales.has(locale))
    if (missing.length > 0) gaps[page] = missing
  }
  return gaps
}
