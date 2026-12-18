/**
 * Redirect map analysis.
 *
 * Given a table of old URL to new URL, this builds the resolved map and
 * reports the mistakes that quietly cost traffic: chains, loops, self
 * redirects, conflicting rows and temporary status codes on permanent moves.
 *
 * Everything is computed from the table you paste in. No URL is ever
 * requested.
 */

export type RedirectIssueLevel = 'error' | 'warn' | 'info'

export interface RedirectIssue {
  level: RedirectIssueLevel
  code: string
  message: string
  source?: string
}

export interface RedirectRule {
  /** The row as typed. */
  oldUrl: string
  /** The row as typed. */
  newUrl: string
  /** The HTTP status the rule uses. */
  status: number
  /** A normalised key used to compare URLs. */
  oldKey: string
  newKey: string
  /** How many hops the browser needs to reach the final URL. */
  hops: number
  /** The URL the browser ends up at. */
  finalUrl: string
  /** The chain of URLs travelled, starting with the old URL. */
  chain: string[]
  /** True when the rule redirects to a URL that is itself redirected. */
  isChain: boolean
  /** True when the rule never reaches a final URL. */
  isLoop: boolean
  /** True when the rule points at itself. */
  isSelf: boolean
  issues: RedirectIssue[]
}

export interface RedirectAnalysis {
  rules: RedirectRule[]
  issues: RedirectIssue[]
  /** Rules that reach the same final URL from more than one place. */
  manyToOne: { finalUrl: string; sources: string[] }[]
  valid: boolean
  summary: string[]
}

/** Status codes that are safe for a permanent move. */
export const PERMANENT_STATUSES = [301, 308]
/** Status codes that mean "this is temporary". */
export const TEMPORARY_STATUSES = [302, 303, 307]

/**
 * Normalise a URL so two spellings of the same address compare equal:
 * the host is lower-cased, a default port and a trailing slash are dropped,
 * and the fragment is removed.
 */
export function normaliseUrl(value: string): string {
  const clean = value.trim()
  if (!clean) return ''
  try {
    const url = new URL(clean)
    const host = url.host.toLowerCase()
    const path = url.pathname.replace(/\/+$/, '')
    const query = url.search
    return `${host}${path}${query}`
  } catch {
    return clean.toLowerCase().replace(/\/+$/, '')
  }
}

/** True when the value looks like an absolute http(s) URL. */
export function isAbsoluteUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Parse the pasted table. Each row is `old | new` or `old | new | status`,
 * separated by a pipe, a tab or a comma.
 */
export function parseRedirectRows(text: string): {
  oldUrl: string
  newUrl: string
  status: number
  raw: string
}[] {
  const rows: { oldUrl: string; newUrl: string; status: number; raw: string }[] = []

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const parts = line
      .split(/\s*[|,\t]\s*/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0)

    if (parts.length < 2) continue

    const oldUrl = parts[0]
    let status = 301
    let newUrl = parts[1]

    if (parts.length >= 3) {
      const maybeStatus = Number.parseInt(parts[2], 10)
      if (Number.isFinite(maybeStatus)) {
        status = maybeStatus
        newUrl = parts.slice(1, parts.length - 1).join('|') || parts[1]
      }
    }

    rows.push({ oldUrl, newUrl, status, raw: line })
  }

  return rows
}

/** Resolve the whole map and collect every problem. */
export function analyseRedirects(text: string): RedirectAnalysis {
  const rows = parseRedirectRows(text)
  const issues: RedirectIssue[] = []
  const summary: string[] = []

  // A map from the normalised source to its destination.
  const targetOf = new Map<string, string>()
  const statusOf = new Map<string, number>()
  const sourceOf = new Map<string, string>()
  /** The destination text of each rule, keyed by the normalised target. */
  const destText = new Map<string, string>()

  for (const row of rows) {
    const oldKey = normaliseUrl(row.oldUrl)
    const newKey = normaliseUrl(row.newUrl)

    if (!destText.has(newKey)) destText.set(newKey, row.newUrl)

    if (targetOf.has(oldKey) && targetOf.get(oldKey) !== newKey) {
      issues.push({
        level: 'error',
        code: 'duplicate-source',
        source: row.oldUrl,
        message: `"${row.oldUrl}" is listed more than once with different destinations. A server can only send one response, so one of the rows will be ignored.`,
      })
    }

    targetOf.set(oldKey, newKey)
    statusOf.set(oldKey, row.status)
    sourceOf.set(oldKey, row.oldUrl)
  }

  // Walk each rule to its final destination.
  const rules: RedirectRule[] = []
  const finalTargets = new Map<string, string[]>()

  for (const row of rows) {
    const oldKey = normaliseUrl(row.oldUrl)
    const newKey = normaliseUrl(row.newUrl)
    const ruleIssues: RedirectIssue[] = []

    const chain: string[] = [row.oldUrl]
    let current = newKey
    let hops = 1
    let isLoop = false
    const seen = new Set<string>([oldKey])

    while (targetOf.has(current)) {
      if (seen.has(current)) {
        isLoop = true
        break
      }
      seen.add(current)
      const next = targetOf.get(current) ?? current
      chain.push(sourceOf.get(current) ?? current)
      current = next
      hops += 1
      if (hops > 50) {
        isLoop = true
        break
      }
    }

    const isSelf = oldKey === newKey
    const isChain = !isSelf && !isLoop && targetOf.has(newKey)

    if (isSelf) {
      ruleIssues.push({
        level: 'error',
        code: 'self-redirect',
        source: row.oldUrl,
        message: 'This URL redirects to itself. Browsers will show an error.',
      })
    }

    if (isLoop) {
      ruleIssues.push({
        level: 'error',
        code: 'redirect-loop',
        source: row.oldUrl,
        message: `This URL is part of a redirect loop: ${chain.join(' → ')}.`,
      })
    } else if (isChain) {
      ruleIssues.push({
        level: 'warn',
        code: 'redirect-chain',
        source: row.oldUrl,
        message: `This URL redirects to "${row.newUrl}", which is itself redirected. Browsers follow the whole chain, and search engines treat the intermediate hop as a soft signal. Point the old URL straight at the final destination.`,
      })
    }

    if (isAbsoluteUrl(row.newUrl) && !isAbsoluteUrl(row.oldUrl)) {
      ruleIssues.push({
        level: 'info',
        code: 'mixed-form',
        source: row.oldUrl,
        message: 'The source is a path and the destination is an absolute URL. Both work, but keeping one style makes the map easier to audit.',
      })
    }

    if (!isAbsoluteUrl(row.oldUrl) && !row.oldUrl.startsWith('/')) {
      ruleIssues.push({
        level: 'warn',
        code: 'relative-source',
        source: row.oldUrl,
        message: 'The source is neither an absolute URL nor a root-relative path.',
      })
    }

    if (PERMANENT_STATUSES.includes(row.status)) {
      // Correct for a permanent move.
    } else if (TEMPORARY_STATUSES.includes(row.status)) {
      ruleIssues.push({
        level: 'warn',
        code: 'temporary-status',
        source: row.oldUrl,
        message: `Status ${row.status} is temporary. Use 301 for a move that is meant to be permanent — a temporary redirect does not pass the ranking signals.`,
      })
    } else {
      ruleIssues.push({
        level: 'warn',
        code: 'odd-status',
        source: row.oldUrl,
        message: `Status ${row.status} is not a redirect status.`,
      })
    }

    const finalUrl = isLoop || isSelf ? row.newUrl : (destText.get(current) ?? current)
    if (!isLoop && !isSelf) {
      const list = finalTargets.get(finalUrl) ?? []
      list.push(row.oldUrl)
      finalTargets.set(finalUrl, list)
    }

    issues.push(...ruleIssues)

    rules.push({
      oldUrl: row.oldUrl,
      newUrl: row.newUrl,
      status: row.status,
      oldKey,
      newKey,
      hops,
      finalUrl,
      chain,
      isChain,
      isLoop,
      isSelf,
      issues: ruleIssues,
    })
  }

  const manyToOne = [...finalTargets.entries()]
    .filter(([, sources]) => sources.length > 1)
    .map(([finalUrl, sources]) => ({ finalUrl, sources }))
    .sort((a, b) => b.sources.length - a.sources.length)

  for (const group of manyToOne) {
    issues.push({
      level: 'info',
      code: 'many-to-one',
      message: `${group.sources.length} URLs all redirect to ${group.finalUrl}. That is normal when several old pages become one, but check that each old URL really belongs to the new page.`,
    })
  }

  const errors = issues.filter((issue) => issue.level === 'error').length
  const warnings = issues.filter((issue) => issue.level === 'warn').length

  summary.push(`${rules.length} redirect rule${rules.length === 1 ? '' : 's'} checked.`)
  if (errors > 0) summary.push(`${errors} problem${errors === 1 ? '' : 's'} will break the redirect.`)
  if (warnings > 0) summary.push(`${warnings} thing${warnings === 1 ? '' : 's'} to review.`)
  if (rules.length === 0) summary.push('Paste a table of old and new URLs to check it.')

  return {
    rules,
    issues,
    manyToOne,
    valid: errors === 0,
    summary,
  }
}

/**
 * Follow the redirect chain from one source and report where it ends.
 *
 * The map is keyed by the normalised source URL and holds the destination
 * URL exactly as written.
 */
export function resolveRedirect(
  oldUrl: string,
  map: Record<string, string>,
): { finalUrl: string; hops: number; chain: string[]; loop: boolean } {
  const chain: string[] = [oldUrl]
  const seen = new Set<string>([normaliseUrl(oldUrl)])
  let currentKey = normaliseUrl(oldUrl)
  let hops = 0
  let lastText = oldUrl

  for (;;) {
    const next = map[currentKey]
    if (next === undefined) break
    chain.push(next)
    lastText = next
    hops += 1
    const nextKey = normaliseUrl(next)
    if (seen.has(nextKey)) return { finalUrl: next, hops, chain, loop: true }
    seen.add(nextKey)
    currentKey = nextKey
    if (hops > 100) return { finalUrl: next, hops, chain, loop: true }
  }

  return { finalUrl: lastText, hops, chain, loop: false }
}

/** Build the normalised source to destination map used by `resolveRedirect`. */
export function buildRedirectMap(rows: { oldUrl: string; newUrl: string }[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const row of rows) {
    map[normaliseUrl(row.oldUrl)] = row.newUrl
  }
  return map
}

/** Render the analysed map as a CSV file. */
export function redirectsToCsv(analysis: RedirectAnalysis): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const lines = [
    ['old_url', 'new_url', 'status', 'hops', 'final_url', 'flags'].map(escape).join(','),
  ]

  for (const rule of analysis.rules) {
    const flags = [
      rule.isSelf ? 'self-redirect' : '',
      rule.isLoop ? 'loop' : '',
      rule.isChain ? 'chain' : '',
      TEMPORARY_STATUSES.includes(rule.status) ? 'temporary-status' : '',
      ...rule.issues.filter((issue) => issue.code === 'relative-source').map(() => 'invalid-source'),
    ]
      .filter(Boolean)
      .join(' ')

    lines.push(
      [
        rule.oldUrl,
        rule.newUrl,
        String(rule.status),
        String(rule.hops),
        rule.finalUrl,
        flags,
      ]
        .map(escape)
        .join(','),
    )
  }

  return lines.join('\n')
}
