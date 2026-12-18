import { contentTokens, tokenize } from './text-measure'
import { STOP_WORDS } from './seo-data'

/**
 * Internal linking plan builder.
 *
 * Pages are compared with a TF-IDF cosine similarity over the content words
 * of their titles. For every page the tool proposes the most similar pages
 * as link targets, writes anchor text for each link, and points out pages
 * that nothing links to.
 *
 * The similarity is a plain text statistic — it does not know your site's
 * traffic, its authority or what a reader would actually find useful.
 */

export interface LinkPage {
  path: string
  title: string
  section: string
}

export interface LinkSection {
  name: string
  description: string
  /** Hub sections act as the linking centre for the pages inside them. */
  isHub: boolean
}

export interface LinkOptions {
  /** How many links each page should send. */
  linksPerPage: number
  /** Similarity below which two pages are considered unrelated. */
  threshold: number
  /** The most pages one anchor text may be used for. */
  anchorLimit: number
}

export interface LinkRow {
  fromPath: string
  fromTitle: string
  toPath: string
  toTitle: string
  anchor: string
  anchorStyle: 'title' | 'phrase' | 'descriptive'
  similarity: number
  sharedTerms: string[]
}

export interface OrphanPage {
  path: string
  title: string
  reason: string
}

export interface LinkPlan {
  pages: LinkPage[]
  rows: LinkRow[]
  orphans: OrphanPage[]
  inbound: Record<string, number>
  outbound: Record<string, number>
  hub: LinkPage | null
  unmatched: LinkPage[]
  notes: string[]
}

/** Default options. */
export const DEFAULT_LINK_OPTIONS: LinkOptions = {
  linksPerPage: 3,
  threshold: 0.05,
  anchorLimit: 3,
}

/**
 * Parse a page list. Each line is `path | title`, or just a title when no
 * path is known. The section is taken from the first path segment unless the
 * line names one.
 */
export function parsePages(text: string): LinkPage[] {
  const pages: LinkPage[] = []
  const seen = new Set<string>()

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line.split('|').map((part) => part.trim())
    const hasPath = parts.length > 1 && parts[0].startsWith('/')
    const path = hasPath ? parts[0] : ''
    const title = hasPath ? parts.slice(1).join('|').trim() : parts[0]

    if (!title) continue
    const key = `${path}::${title}`
    if (seen.has(key)) continue
    seen.add(key)

    const section = path ? (path.split('/').filter(Boolean)[0] ?? '') : ''
    pages.push({ path, title, section })
  }

  return pages
}

/**
 * Parse a section map. Each line is `name`, or `name | description`. A name
 * ending in `*` marks the section as a hub.
 */
export function parseSections(text: string): LinkSection[] {
  const sections: LinkSection[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const parts = line.split('|').map((part) => part.trim())
    const isHub = parts[0].endsWith('*')
    const name = (isHub ? parts[0].slice(0, -1) : parts[0]).trim()
    if (!name) continue
    sections.push({ name, description: parts.slice(1).join('|').trim(), isHub })
  }
  return sections
}

/** The content words of a title, with stop words removed. */
function pageTokens(page: LinkPage): string[] {
  const words = contentTokens(page.title, 3).filter((word) => !STOP_WORDS.includes(word))
  if (words.length > 0) return words
  return contentTokens(page.title, 2)
}

/** Inverse document frequency for every token in the page set. */
function inverseDocumentFrequency(pages: LinkPage[]): Map<string, number> {
  const documentCount = new Map<string, number>()
  for (const page of pages) {
    for (const token of new Set(pageTokens(page))) {
      documentCount.set(token, (documentCount.get(token) ?? 0) + 1)
    }
  }
  const idf = new Map<string, number>()
  const total = Math.max(pages.length, 1)
  for (const [token, count] of documentCount) {
    idf.set(token, Math.log((total + 1) / (count + 0.5)))
  }
  return idf
}

/** Cosine similarity of two TF-IDF vectors. */
function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0
  let normA = 0
  let normB = 0
  for (const value of a.values()) normA += value * value
  for (const value of b.values()) normB += value * value
  if (normA === 0 || normB === 0) return 0
  for (const [token, value] of a) {
    const other = b.get(token)
    if (other) dot += value * other
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

/** Build the TF-IDF vector for one page. */
function pageVector(page: LinkPage, idf: Map<string, number>): Map<string, number> {
  const vector = new Map<string, number>()
  for (const token of pageTokens(page)) {
    vector.set(token, (vector.get(token) ?? 0) + (idf.get(token) ?? 0))
  }
  return vector
}

/** The content words two pages have in common, rarest first. */
function sharedTerms(a: LinkPage, b: LinkPage, idf: Map<string, number>): string[] {
  const setA = new Set(pageTokens(a))
  const setB = new Set(pageTokens(b))
  const shared: string[] = []
  for (const token of setA) if (setB.has(token)) shared.push(token)
  shared.sort((x, y) => (idf.get(y) ?? 0) - (idf.get(x) ?? 0))
  return shared.slice(0, 3)
}

/**
 * The anchor text candidates for a target page, best first.
 *
 * "title" is the page title trimmed to a readable length, "phrase" is its
 * keyword phrase, and "descriptive" adds a small lead-in word.
 */
export function anchorCandidates(target: LinkPage): {
  anchor: string
  style: LinkRow['anchorStyle']
}[] {
  const candidates: { anchor: string; style: LinkRow['anchorStyle'] }[] = []

  const words = target.title.split(/\s+/)
  const trimmedTitle = words.length > 10 ? words.slice(0, 10).join(' ') + '…' : target.title
  if (trimmedTitle.trim()) candidates.push({ anchor: trimmedTitle.trim(), style: 'title' })

  const phrase = pageTokens(target).slice(0, 3).join(' ')
  if (phrase && phrase !== trimmedTitle.trim()) {
    candidates.push({ anchor: phrase, style: 'phrase' })
  }

  if (phrase) {
    const descriptive = `our guide to ${phrase}`
    if (!candidates.some((candidate) => candidate.anchor === descriptive)) {
      candidates.push({ anchor: descriptive, style: 'descriptive' })
    }
  }

  return candidates
}

/**
 * Build the linking plan.
 */
export function buildLinkPlan(
  pages: LinkPage[],
  sections: LinkSection[],
  options: Partial<LinkOptions> = {},
): LinkPlan {
  const settings: LinkOptions = { ...DEFAULT_LINK_OPTIONS, ...options }
  const notes: string[] = []
  const idf = inverseDocumentFrequency(pages)
  const vectors = new Map(pages.map((page) => [page.path || page.title, pageVector(page, idf)]))

  const inbound: Record<string, number> = {}
  const outbound: Record<string, number> = {}
  for (const page of pages) {
    const key = page.path || page.title
    inbound[key] = 0
    outbound[key] = 0
  }

  const anchorUse = new Map<string, number>()
  const rows: LinkRow[] = []
  const unmatched: LinkPage[] = []

  const hubNames = new Set(sections.filter((section) => section.isHub).map((section) => section.name))

  for (const page of pages) {
    const key = page.path || page.title
    const vector = vectors.get(key)
    if (!vector) continue

    const scored = pages
      .filter((candidate) => candidate !== page)
      .map((candidate) => ({
        candidate,
        score: cosine(vector, vectors.get(candidate.path || candidate.title) ?? new Map()),
      }))
      .filter((entry) => entry.score >= settings.threshold)
      .sort((a, b) => b.score - a.score)

    if (scored.length === 0) {
      unmatched.push(page)
      continue
    }

    const chosen = scored.slice(0, settings.linksPerPage)
    for (const entry of chosen) {
      const target = entry.candidate
      const targetKey = target.path || target.title

      // Anchor diversity: prefer a phrasing that is not already over-used.
      const candidates = anchorCandidates(target)
      const chosenAnchor =
        candidates.find(
          (candidate) => (anchorUse.get(candidate.anchor) ?? 0) < settings.anchorLimit,
        ) ?? candidates[0]

      if (!chosenAnchor) continue

      anchorUse.set(chosenAnchor.anchor, (anchorUse.get(chosenAnchor.anchor) ?? 0) + 1)
      inbound[targetKey] = (inbound[targetKey] ?? 0) + 1
      outbound[key] = (outbound[key] ?? 0) + 1

      rows.push({
        fromPath: page.path,
        fromTitle: page.title,
        toPath: target.path,
        toTitle: target.title,
        anchor: chosenAnchor.anchor,
        anchorStyle: chosenAnchor.style,
        similarity: Math.round(entry.score * 1000) / 1000,
        sharedTerms: sharedTerms(page, target, idf),
      })
    }
  }

  // Hub sections link out to every page inside them.
  if (hubNames.size > 0) {
    for (const section of sections) {
      if (!section.isHub) continue
      const hubPages = pages.filter((page) => page.section === section.name)
      if (hubPages.length === 0) continue
      const hub = hubPages[0]
      for (const member of hubPages.slice(1)) {
        const memberKey = member.path || member.title
        if ((inbound[memberKey] ?? 0) === 0) {
          const candidates = anchorCandidates(member)
          const anchor = candidates[0]
          if (!anchor) continue
          rows.push({
            fromPath: hub.path,
            fromTitle: hub.title,
            toPath: member.path,
            toTitle: member.title,
            anchor: anchor.anchor,
            anchorStyle: 'title',
            similarity: 0,
            sharedTerms: [],
          })
          inbound[memberKey] = (inbound[memberKey] ?? 0) + 1
          outbound[hub.path || hub.title] = (outbound[hub.path || hub.title] ?? 0) + 1
        }
      }
    }
  }

  const orphans: OrphanPage[] = pages
    .filter((page) => (inbound[page.path || page.title] ?? 0) === 0)
    .map((page) => ({
      path: page.path,
      title: page.title,
      reason: unmatched.some((entry) => entry.title === page.title)
        ? 'No other page shares enough words with it, so nothing was matched to it.'
        : 'No other page links to it in this plan.',
    }))

  let hub: LinkPage | null = null
  let bestInbound = 0
  for (const page of pages) {
    const count = inbound[page.path || page.title] ?? 0
    if (count > bestInbound) {
      bestInbound = count
      hub = page
    }
  }

  if (pages.length < 2) {
    notes.push('Add at least two pages to build a linking plan.')
  }
  if (unmatched.length > 0) {
    notes.push(
      `${unmatched.length} page${unmatched.length === 1 ? '' : 's'} had no similar page above the similarity threshold of ${settings.threshold}.`,
    )
  }
  if (orphans.length > 0) {
    notes.push(
      `${orphans.length} page${orphans.length === 1 ? ' is' : 's are'} left without an inbound link. A site-wide navigation, a footer link or a link from a related article fixes that.`,
    )
  }
  notes.push(
    'Similarity is a text statistic over the page titles. Check every suggestion against what a reader would actually find useful.',
  )

  return { pages, rows, orphans, inbound, outbound, hub, unmatched, notes }
}

/** Render the plan as a Markdown table. */
export function planToMarkdown(plan: LinkPlan): string {
  const lines: string[] = []
  lines.push('# Internal linking plan')
  lines.push('')
  lines.push('| From | To | Anchor text | Similarity | Shared terms |')
  lines.push('| --- | --- | --- | --- | --- |')
  for (const row of plan.rows) {
    lines.push(
      `| ${row.fromPath || row.fromTitle} | ${row.toPath || row.toTitle} | ${row.anchor} | ${row.similarity} | ${row.sharedTerms.join(', ')} |`,
    )
  }
  if (plan.orphans.length > 0) {
    lines.push('')
    lines.push('## Orphan pages')
    lines.push('')
    for (const orphan of plan.orphans) {
      lines.push(`- ${orphan.path || orphan.title} — ${orphan.reason}`)
    }
  }
  return lines.join('\n')
}

/** The words of a query, used when matching pages to a target keyword. */
export function keywordTokens(keyword: string): string[] {
  return tokenize(keyword).filter((word) => !STOP_WORDS.includes(word))
}
