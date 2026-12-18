import type { ToolMeta } from '@/types/tool'
import { CATEGORY_BY_ID } from '@/data/categories'

export type MatchField =
  | 'exact'
  | 'name'
  | 'keyword'
  | 'alias'
  | 'description'
  | 'tag'
  | 'category'
  | 'fuzzy'

export interface SearchResult {
  tool: ToolMeta
  score: number
  matchedOn: MatchField
}

/** Lowercase, strip diacritics and collapse whitespace/punctuation. */
export function normalise(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokens(value: string): string[] {
  return normalise(value).split(' ').filter(Boolean)
}

/** True when every token of the query appears in the target token list. */
function containsAllTokens(queryTokens: string[], targetTokens: string[]): boolean {
  if (queryTokens.length === 0) return false
  const target = new Set(targetTokens)
  return queryTokens.every((token) => target.has(token))
}

/** Levenshtein distance, capped for performance. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
      current.push(value)
      if (value < best) best = value
    }
    if (best > max) return max + 1
    previous = current
  }
  return previous[b.length]
}

/** Fuzzy match: are the query's characters a subsequence of the target? */
function isSubsequence(query: string, target: string): boolean {
  let i = 0
  for (let j = 0; j < target.length && i < query.length; j++) {
    if (target[j] === query[i]) i++
  }
  return i === query.length
}

/**
 * Score a single tool against a normalised query.
 * Returns `null` when the tool does not match at all.
 */
function scoreTool(tool: ToolMeta, query: string, queryTokens: string[]): SearchResult | null {
  const name = normalise(tool.name)
  const category = CATEGORY_BY_ID[tool.categoryId]

  if (name === query) {
    return { tool, score: 1000 + (tool.popular ? 20 : 0), matchedOn: 'exact' }
  }

  if (name.startsWith(query)) {
    return { tool, score: 620 + (tool.popular ? 20 : 0), matchedOn: 'name' }
  }

  const nameTokens = tokens(tool.name)

  if (containsAllTokens(queryTokens, nameTokens)) {
    return { tool, score: 520 + (tool.popular ? 20 : 0), matchedOn: 'name' }
  }

  for (const keyword of tool.keywords) {
    const normalisedKeyword = normalise(keyword)
    if (normalisedKeyword === query) {
      return { tool, score: 480, matchedOn: 'keyword' }
    }
    if (normalisedKeyword.startsWith(query)) {
      return { tool, score: 430, matchedOn: 'keyword' }
    }
  }

  for (const alias of tool.aliases) {
    const normalisedAlias = normalise(alias)
    if (normalisedAlias.includes(query)) {
      return { tool, score: 380, matchedOn: 'alias' }
    }
    if (containsAllTokens(queryTokens, tokens(alias))) {
      return { tool, score: 330, matchedOn: 'alias' }
    }
  }

  if (name.includes(query)) {
    return { tool, score: 300, matchedOn: 'name' }
  }

  for (const keyword of tool.keywords) {
    if (normalise(keyword).includes(query)) {
      return { tool, score: 260, matchedOn: 'keyword' }
    }
  }

  if (normalise(tool.description).includes(query)) {
    return { tool, score: 190, matchedOn: 'description' }
  }

  for (const tag of tool.tags) {
    if (normalise(tag) === query) {
      return { tool, score: 175, matchedOn: 'tag' }
    }
  }

  if (category && normalise(category.name).includes(query)) {
    return { tool, score: 150, matchedOn: 'category' }
  }

  if (containsAllTokens(queryTokens, tokens(tool.description))) {
    return { tool, score: 120, matchedOn: 'description' }
  }

  // Light typo tolerance: every query token must be close to a name token.
  if (queryTokens.length > 0 && queryTokens.length <= 3) {
    const allClose = queryTokens.every((queryToken) => {
      if (nameTokens.includes(queryToken)) return true
      if (queryToken.length < 4) return false
      return nameTokens.some(
        (nameToken) => nameToken.length >= 4 && editDistance(queryToken, nameToken, 1) <= 1,
      )
    })
    if (allClose) return { tool, score: 90, matchedOn: 'fuzzy' }
  }

  if (query.length >= 3 && isSubsequence(query.replace(/\s/g, ''), name.replace(/\s/g, ''))) {
    return { tool, score: 55, matchedOn: 'fuzzy' }
  }

  return null
}

/**
 * Search the catalogue.
 *
 * Results are ordered by relevance. Featured and popular tools get a small
 * boost so equally-relevant tools surface the better ones first.
 */
export function searchTools(
  tools: ToolMeta[],
  query: string,
  limit = 40,
): SearchResult[] {
  const normalisedQuery = normalise(query)
  if (!normalisedQuery) return []

  const queryTokens = normalisedQuery.split(' ').filter(Boolean)
  const results: SearchResult[] = []

  for (const tool of tools) {
    if (tool.status !== 'live') continue
    const result = scoreTool(tool, normalisedQuery, queryTokens)
    if (!result) continue
    const boost = (tool.featured ? 1.05 : 1) * (tool.popular ? 1.03 : 1)
    results.push({ ...result, score: result.score * boost })
  }

  results.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
  return results.slice(0, limit)
}

/**
 * Curated intent hints.
 *
 * When a search finds nothing, people usually describe the job rather than the
 * tool: "make image smaller", "JSON beautifier", "combine documents". These
 * patterns point at the tool that does that job.
 */
const INTENT_HINTS: { pattern: RegExp; slugs: string[] }[] = [
  {
    pattern: /\b(image|picture|photo|bitmap)\b.*\b(smaller|small|shrink|reduce|compress|lighten)\b/i,
    slugs: ['image-compressor'],
  },
  {
    pattern: /\b(json)\b.*\b(beautif|prettif|format|tidy|pretty)\w*/i,
    slugs: ['json-formatter'],
  },
  {
    pattern: /\b(combine|merge|join)\b.*\b(document|pdf|file)\w*/i,
    slugs: ['pdf-merger'],
  },
  {
    pattern: /\b(password|passphrase)\b/i,
    slugs: ['password-generator'],
  },
  {
    pattern: /\b(word|count)\b.*\b(text|words?)\b/i,
    slugs: ['word-counter'],
  },
  {
    pattern: /\b(qr)\b.*\b(code)\b/i,
    slugs: ['qr-code-generator'],
  },
]

/** Fallback tools shown when nothing at all matches. */
const FALLBACK_SLUGS = ['word-counter', 'json-formatter', 'image-compressor', 'password-generator']

/**
 * Suggestions shown when a search returns nothing.
 *
 * With a query, the intent hints and alias overlap pick the closest matches;
 * without one, a small set of popular tools is offered instead.
 */
export function noResultSuggestions(tools: ToolMeta[], query = ''): ToolMeta[] {
  const picks: ToolMeta[] = []
  const seen = new Set<string>()
  const push = (tool: ToolMeta | undefined) => {
    if (!tool || seen.has(tool.id)) return
    seen.add(tool.id)
    picks.push(tool)
  }

  const queryTokens = new Set(tokens(query))

  if (queryTokens.size > 0) {
    for (const hint of INTENT_HINTS) {
      if (!hint.pattern.test(query)) continue
      for (const slug of hint.slugs) push(tools.find((tool) => tool.slug === slug))
    }

    if (picks.length === 0) {
      const scored = tools
        .map((tool) => {
          const haystack = new Set(
            [tool.name, ...tool.aliases, ...tool.keywords].flatMap((value) => tokens(value)),
          )
          let hits = 0
          for (const token of queryTokens) if (haystack.has(token)) hits += 1
          return { tool, hits }
        })
        .filter((entry) => entry.hits >= 2)
        .sort((a, b) => b.hits - a.hits || a.tool.name.localeCompare(b.tool.name))

      for (const entry of scored.slice(0, 4)) push(entry.tool)
    }
  }

  if (picks.length === 0) {
    for (const slug of FALLBACK_SLUGS) push(tools.find((tool) => tool.slug === slug))
  }

  return picks.slice(0, 4)
}

/** Highlight the parts of a string that matched the query. */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const normalisedQuery = normalise(query)
  if (!normalisedQuery) return [{ text, match: false }]

  const lower = text.toLowerCase()
  const parts: { text: string; match: boolean }[] = []
  let cursor = 0
  let index = lower.indexOf(normalisedQuery)

  while (index !== -1) {
    if (index > cursor) parts.push({ text: text.slice(cursor, index), match: false })
    parts.push({ text: text.slice(index, index + normalisedQuery.length), match: true })
    cursor = index + normalisedQuery.length
    index = lower.indexOf(normalisedQuery, cursor)
  }

  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false })
  return parts.length > 0 ? parts : [{ text, match: false }]
}
